import { expect, it } from '@jest/globals';
import { transformSync } from '@babel/core';
import plugin from '../src';

/**
 * @param {string} body
 * @param {{ node?: string, ie?: string }} targets
 */
function compile(body, targets = { node: 'current' }) {
  const events = /** @type {(string | [string, unknown, boolean])[]} */ ([]);

  const track = (name = 'task') => {
    events.push(name);

    return (/** @type {unknown} */ value, /** @type {boolean} */ isError) => {
      events.push([name, value, isError]);

      return value;
    };
  };

  const result = /** @type {import('@babel/core').BabelFileResult} */ (
    transformSync(`import {track} from 'tracker'; export async function run(input) { ${body} }`, {
      configFile: false,
      babelrc: false,
      plugins: [[plugin, { functionName: 'track', moduleName: 'tracker' }]],
      presets: [['@babel/preset-env', { targets }]],
    })
  );

  const { code } = /** @type {{ code: string }} */ (result);
  const output = /** @type {{ run: (...args: unknown[]) => Promise<unknown> }} */ ({});
  const load = new Function('require', 'exports', 'events', code);
  load(() => ({ track }), output, events);

  return { run: output.run, events, code };
}

it.each(['track();', 'const name="task";track(name);'])(
  'tracks fulfillment and rejection of returned promises with %s',
  async (start) => {
    const { run, events } = compile(`${start} return input;`);
    const value = {};
    const pending = run(Promise.resolve(value));
    expect(events).toEqual(['task']);
    await expect(pending).resolves.toBe(value);
    expect(events[1][1]).toBe(value);

    await expect(run(Promise.reject(undefined))).rejects.toBeUndefined();
    expect(events).toStrictEqual([
      'task',
      ['task', value, false],
      'task',
      ['task', undefined, true],
    ]);
  },
);

it('preserves the distinction between returning and awaiting in a user try/catch', async () => {
  const error = new Error('test');
  const direct = compile('track(); try { return input; } catch { return 1; }');
  await expect(direct.run(Promise.reject(error))).rejects.toBe(error);
  expect(direct.events).toEqual(['task', ['task', error, true]]);
  const awaited = compile('track(); try { return await input; } catch { return 1; }');
  await expect(awaited.run(Promise.reject(error))).resolves.toBe(1);
  expect(awaited.events).toEqual(['task', ['task', 1, false]]);
});

it('runs finally before adopting the returned promise', async () => {
  const { run, events } = compile("track(); try{return input}finally{events.push('release')}");
  const pending = run(Promise.resolve(2));
  expect(events).toEqual(['task', 'release']);
  await expect(pending).resolves.toBe(2);
  expect(events).toEqual(['task', 'release', ['task', 2, false]]);
});

it('does not wait for a return canceled by finally', async () => {
  const { run, events } = compile('track(); try{return input}finally{return 42}');
  await expect(run(new Promise(() => {}))).resolves.toBe(42);
  expect(events).toEqual(['task', ['task', 42, false]]);
});

it('settles a custom thenable once for nested trackers', async () => {
  const { run, events } = compile("track('a');track('b');if(input){track('c');return input}");
  let count = 0;
  await expect(
    run({
      /** @param {(value: number) => void} resolve */
      then(resolve) {
        count += 1;
        resolve(3);
      },
    }),
  ).resolves.toBe(3);
  expect(count).toBe(1);
  expect(events).toEqual(['a', 'b', 'c', ['c', 3, false], ['b', 3, false], ['a', 3, false]]);
});

it('keeps overlapping calls independent when they settle in reverse order', async () => {
  const { run, events } = compile('track(input.name);await input.wait;return input.result;');
  let resume = console.log;

  const wait = new Promise((resolve) => {
    resume = resolve;
  });

  const first = run({ name: 'a', wait, result: 1 });
  await expect(run({ name: 'b', result: 2 })).resolves.toBe(2);
  expect(events).toEqual(['a', 'b', ['b', 2, false]]);
  resume();
  await expect(first).resolves.toBe(1);
  expect(events[3]).toEqual(['a', 1, false]);
});

it.each(['return;', '', 'return 1;'])('does not suspend for %s', async (exit) => {
  const { run, events } = compile(`track();${exit}`);
  const result = run();
  expect(events).toHaveLength(2);
  await result;
});

it('keeps a single explicit await and leaves nested functions alone', async () => {
  const { run, code, events } = compile(
    'track(); function read(){return input} return await read();',
  );

  expect(code.match(/\bawait\b/g)).toHaveLength(1);
  const error = new Error('await');
  await expect(run(Promise.reject(error))).rejects.toBe(error);
  expect(events).toEqual(['task', ['task', error, true]]);
});

it.each(['track(); return input;', 'track(); try{return input}finally{events.push("release")}'])(
  'supports Babel async lowering for %s',
  async (body) => {
    const { run, events, code } = compile(body, { ie: '11' });
    expect(code).not.toContain('async function run');
    const error = new Error('rejected');
    await expect(run(Promise.reject(error))).rejects.toBe(error);
    expect(events[events.length - 1]).toEqual(['task', error, true]);
    await expect(run(Promise.resolve(2))).resolves.toBe(2);
    expect(events[events.length - 1]).toEqual(['task', 2, false]);
  },
);

it('does not adopt a thrown promise as a successful return', async () => {
  const { run, events } = compile('track(); await 1; throw input;');
  const promise = Promise.resolve(2);
  await expect(run(promise)).rejects.toBe(promise);
  expect(events[1][1]).toBe(promise);
  expect(events[1][2]).toBe(true);
});

it('keeps an enclosing catch outside a nested tracked return', async () => {
  const { run, events } = compile(
    "try{track('inner');return input;}catch{return 0;}finally{events.push('release')}",
  );

  const error = new Error('rejected');
  const result = run(Promise.reject(error));
  expect(events).toEqual(['inner', 'release']);
  await expect(result).rejects.toBe(error);
  expect(events).toEqual(['inner', 'release', ['inner', error, true]]);
});

it('closes for-await iterators before reporting the result', async () => {
  const { run, events } = compile('track(); for await (const item of input){return item;}');

  async function* items() {
    try {
      yield 3;
    } finally {
      events.push('closed');
    }
  }

  await expect(run(items())).resolves.toBe(3);
  expect(events).toEqual(['task', 'closed', ['task', 3, false]]);
});

it('preserves a labeled exit through Babel async loop lowering', async () => {
  const { run, events } = compile(
    'track(); for await (const item of input) { if (item) return item; } return null;',
    { ie: '11' },
  );

  async function* items() {
    try {
      yield 0;
      yield 2;
    } finally {
      events.push('closed');
    }
  }

  expect(await run(items())).toBe(2);
  expect(events).toEqual(['task', 'closed', ['task', 2, false]]);
});
