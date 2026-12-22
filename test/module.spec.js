import { execFileSync } from 'node:child_process';
import { expect, it } from '@jest/globals';
import { transformSync } from '@babel/core';
import plugin from '../src';

/** @param {string} source */
const url = (source) => `data:text/javascript;base64,${Buffer.from(source).toString('base64')}`;

const moduleName = url(`
  export const shared = 17;
  export function track(label) {
    if (label === 'fail') throw new Error('start');
    events.push(label);
    return (value, flag) => {
      events.push([label, flag, flag ? value.message : typeof value]);
      return value;
    };
  }
`);

/**
 * Run real ES modules outside Jest's CommonJS transform.
 * @param {string} body
 * @param {boolean} [asyncContext]
 */
function evaluate(body, asyncContext = true) {
  const result = transformSync(`import {track} from '${moduleName}'; ${body}`, {
    configFile: false,
    babelrc: false,
    plugins: [[plugin, { functionName: 'track', moduleName, asyncContext }]],
  });

  if (!result?.code) {
    throw new Error('Missing transformed module');
  }

  const script = `
    globalThis.events = [];
    try {
      const ns = await import('${url(result.code)}');
      if (ns.increment) ns.increment();
      console.log(JSON.stringify({ events, exports: ns }));
    } catch (error) {
      console.log(JSON.stringify({ events, error: error.message }));
    }
  `;

  return JSON.parse(
    execFileSync(process.execPath, ['--input-type=module', '-e', script], {
      encoding: 'utf8',
    }),
  );
}

it.each([false, true])('preserves ESM bindings with asyncContext = %p', (enabled) => {
  const result = evaluate(
    `
    await 0;
    track('module');
    export const answer = await Promise.resolve(read());
    export let count = answer;
    export default count;
    export function increment() { count++; }
    export { count as live };
    export { shared } from '${moduleName}';
    export const { x, y = x } = { x: 2 };
    export class C { static value = count; }
    export const initial = C.value;
    function read() { return 42; }
  `,
    enabled,
  );

  expect(result.exports).toStrictEqual({
    answer: 42,
    count: 43,
    live: 43,
    default: 42,
    shared: 17,
    x: 2,
    y: 2,
    initial: 42,
  });
  expect(result.events).toStrictEqual([
    'module',
    ...(enabled ? [['module', null, 'object']] : []),
    ['module', false, 'undefined'],
  ]);
});

it('preserves named and anonymous default exports', () => {
  expect(evaluate("track('m'); export default await Promise.resolve(7);").exports.default).toBe(7);
  expect(evaluate("track('m'); await 0; export default class {};").events).toStrictEqual([
    'm',
    ['m', null, 'number'],
    ['m', false, 'undefined'],
  ]);
  expect(
    evaluate(`
    track('m');
    export default class Counter { static value = 2; }
    export const value = await Counter.value;
  `).exports.value,
  ).toBe(2);
});

it('preserves mutable bindings captured by defaults and inferred function names', () => {
  const result = evaluate(`
    track('m');
    export let { n, read = () => n } = await { n: 1 };
    n++;
    export const value = read(), fn = () => value;
    export const name = fn.name;
  `);

  expect(result.exports).toStrictEqual({ n: 2, value: 2, name: 'fn' });
});

it('keeps lexical exports uninitialized until evaluation reaches them', () => {
  const result = evaluate(`
    track('m');
    await 0;
    read();
    export const value = 42;
    function read() { return value; }
  `);

  expect(result.error).toMatch(/before initialization/);
  expect(result.events.at(-1)).toStrictEqual(['m', true, result.error]);
});

it('keeps tracker ownership through nested blocks and for-await exits', () => {
  const result = evaluate(`
    track('a');
    track(await 'b');
    { track('inner'); for await (const x of [1]) { break; } }
    export const value = await 3;
  `);

  expect(result).toStrictEqual({
    exports: { value: 3 },
    events: [
      'a',
      ['a', null, 'string'],
      'b',
      'inner',
      ['inner', null, 'object'],
      ['inner', false, 'undefined'],
      ['b', null, 'number'],
      ['b', false, 'undefined'],
      ['a', false, 'undefined'],
    ],
  });
});

it.each([
  "export const x = await Promise.reject(new Error('boom'));",
  "export default await Promise.reject(new Error('boom'));",
  "await 0; throw new Error('boom');",
  "export const {x} = await { get x() { throw new Error('boom'); } };",
  "await 0; export class C { static { throw new Error('boom'); } }",
])('closes active module trackers on failure in %s', (body) => {
  const result = evaluate(`track('a'); track('b'); ${body}`);
  expect(result.error).toBe('boom');
  expect(result.events).toStrictEqual([
    'a',
    'b',
    ['b', null, expect.any(String)],
    ['b', true, 'boom'],
    ['a', true, 'boom'],
  ]);
});

it('only closes successful starts when a later module marker fails', () => {
  expect(evaluate("track('a'); track('fail'); await 0;")).toStrictEqual({
    error: 'start',
    events: ['a', ['a', true, 'start']],
  });
});

it('leaves modules with suspension only before the marker or inside a function alone', () => {
  expect(evaluate("await 0; track('m'); export async function f() { await 1; }").events).toEqual([
    'm',
  ]);
});
