import { describe, expect, it } from '@jest/globals';
import { transformSync } from '@babel/core';
import plugin from '../src';

/**
 * @param {string} body
 * @param {{ node?: string, ie?: string }} targets
 * @param {boolean} [asyncContext]
 */
function compile(body, targets = { node: 'current' }, asyncContext) {
  const events = /** @type {(string | [string, unknown, boolean | null])[]} */ ([]);

  /** @type {import('../src').Options} */
  const options = { functionName: 'track', moduleName: 'tracker', asyncContext };

  const track = (name = 'task') => {
    events.push(name);

    return (/** @type {unknown} */ value, /** @type {boolean | null} */ isError) => {
      events.push([name, value, isError]);

      return value;
    };
  };

  const result = /** @type {import('@babel/core').BabelFileResult} */ (
    transformSync(`import {track} from 'tracker'; export async function run(input) { ${body} }`, {
      configFile: false,
      babelrc: false,
      plugins: [[plugin, options]],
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

describe.each([{ node: 'current' }, { ie: '11' }])('asyncContext with %p', (targets) => {
  /** @param {string} body */
  const instrument = (body) => compile(body, targets, true);

  it('keeps logical return ownership in a nested tracked block', async () => {
    const { run, events } = instrument(`
      track('outer');
      { track('inner'); return input.enabled && ((await input.p) ?? input.fallback); }
    `);

    const value = {};
    const p = Promise.resolve(value);
    await expect(run({ enabled: false, p })).resolves.toBe(false);
    await expect(run({ enabled: true, p })).resolves.toBe(value);
    expect(events).toStrictEqual([
      'outer',
      'inner',
      ['inner', false, false],
      ['outer', false, false],
      'outer',
      'inner',
      ['inner', p, null],
      ['inner', value, false],
      ['outer', value, false],
    ]);
  });

  it.each([
    'track(); return await input;',
    'track(); return input;',
    'track(); try { return input; } finally {}',
    'const name = "task"; track(name); return input;',
    '{ track(); return input; }',
    '{ track(); return await input; }',
  ])('suspends once on fulfillment and rejection for %s', async (body) => {
    const { run, events } = instrument(body);
    const value = {};
    const p = Promise.resolve(value);
    const pending = run(p);
    expect(events).toStrictEqual(['task', ['task', p, null]]);
    expect(events[1][1]).toBe(p);
    await expect(pending).resolves.toBe(value);
    const error = new Error('rejected');
    const rejected = Promise.reject(error);
    await expect(run(rejected)).rejects.toBe(error);
    expect(events).toStrictEqual([
      'task',
      ['task', p, null],
      ['task', value, false],
      'task',
      ['task', rejected, null],
      ['task', error, true],
    ]);
  });

  it.each(["track('a'); track('b'); return input;", "{ track('a'); track('b'); return input; }"])(
    'suspends the newest tracker and finishes both in reverse order for %s',
    async (body) => {
      const { run, events } = instrument(body);
      const p = Promise.resolve(42);
      await expect(run(p)).resolves.toBe(42);
      const rejected = Promise.reject(undefined);
      await expect(run(rejected)).rejects.toBeUndefined();
      expect(events).toStrictEqual([
        'a',
        'b',
        ['b', p, null],
        ['b', 42, false],
        ['a', 42, false],
        'a',
        'b',
        ['b', rejected, null],
        ['b', undefined, true],
        ['a', undefined, true],
      ]);
    },
  );

  it('uses the first tracker when a later start is skipped', async () => {
    const { run, events } = instrument("{ track('a'); if (input) return input; track('b'); }");
    const p = Promise.resolve(42);
    await expect(run(p)).resolves.toBe(42);
    expect(events).toStrictEqual(['a', ['a', p, null], ['a', 42, false]]);
  });

  it('lets the outer tracker settle a return before an inner marker', async () => {
    const { run, events } = instrument(
      "track('outer'); { if (input) return input; track('inner'); }",
    );

    const resolved = Promise.resolve(3);
    await expect(run(resolved)).resolves.toBe(3);
    const rejected = Promise.reject(4);
    await expect(run(rejected)).rejects.toBe(4);
    expect(events).toStrictEqual([
      'outer',
      ['outer', resolved, null],
      ['outer', 3, false],
      'outer',
      ['outer', rejected, null],
      ['outer', 4, true],
    ]);
  });

  it('keeps generated settlement awaits inside their own function', async () => {
    const { run, events } = instrument(`
      track('outer');
      async function inner() {
        track('inner');
        try { return input; } finally {}
      }
      await inner();
      return 1;
    `);

    const p = Promise.resolve(42);
    await expect(run(p)).resolves.toBe(1);
    expect(events).toStrictEqual([
      'outer',
      'inner',
      ['inner', p, null],
      ['outer', expect.any(Promise), null],
      ['inner', 42, false],
      ['outer', 1, false],
    ]);
    expect(events[3][1]).not.toBe(p);
  });

  it('activates markers after their arguments and leaves earlier awaits alone', async () => {
    const { run, events } = instrument(
      'await 0; track(await "a"); track(await input); await 2; return 3;',
    );

    const p = Promise.resolve('b');
    await expect(run(p)).resolves.toBe(3);
    expect(events).toStrictEqual([
      'a',
      ['a', p, null],
      'b',
      ['b', 2, null],
      ['b', 3, false],
      ['a', 3, false],
    ]);
  });

  it.each(['break;', 'return 42;', 'throw 42;'])(
    'closes the inner iterator on %s',
    async (exit) => {
      const { run, events } = instrument(`
        track('outer');
        { track('inner'); for await (const x of input) { ${exit} } }
      `);

      async function* items() {
        try {
          yield 1;
        } finally {
          events.push('closed');
        }
      }

      const xs = items();
      const failed = exit === 'throw 42;';
      const value = exit === 'break;' ? undefined : 42;

      if (failed) {
        await expect(run(xs)).rejects.toBe(42);
      } else {
        await expect(run(xs)).resolves.toBe(value);
      }

      expect(events).toStrictEqual([
        'outer',
        'inner',
        ['inner', xs, null],
        'closed',
        ['inner', value, failed],
        ['outer', value, failed],
      ]);
    },
  );

  it('preserves pending returns across await in finally and honors overrides', async () => {
    const { run, events } = instrument(`
      track();
      try { return input.p; }
      finally {
        await input.q;
        if (input.override) return await input.override;
      }
    `);

    const p = Promise.resolve(42);
    const q = Promise.resolve();
    await expect(run({ p, q })).resolves.toBe(42);
    const value = {};
    const override = Promise.resolve(value);
    await expect(run({ p, q, override })).resolves.toBe(value);
    const failure = Promise.reject('failed');
    await expect(run({ p, q: failure })).rejects.toBe('failed');
    expect(events).toStrictEqual([
      'task',
      ['task', q, null],
      ['task', p, null],
      ['task', 42, false],
      'task',
      ['task', q, null],
      ['task', override, null],
      ['task', value, false],
      'task',
      ['task', failure, null],
      ['task', 'failed', true],
    ]);
  });

  it('only catches the rejection of an explicit await inside the user try', async () => {
    const { run, events } = instrument(`
      track();
      try { if (input.direct) return input.p; return await input.p; }
      catch { await 0; return 1; }
    `);

    const p = Promise.reject('error');
    await expect(run({ p, direct: true })).rejects.toBe('error');
    await expect(run({ p })).resolves.toBe(1);
    expect(events).toStrictEqual([
      'task',
      ['task', p, null],
      ['task', 'error', true],
      'task',
      ['task', p, null],
      ['task', 0, null],
      ['task', 1, false],
    ]);
  });
});

it.each([
  'track(); return (await input) ?? 0;',
  'track(); return (await input) || 0;',
  'track(); return true && await input;',
  'track(); return input?.missing ?? await input;',
  'track(); return (await input) || input;',
  'track(); {track("inner"); return (await input) ?? input;}',
  'track(); return (0, await input);',
  'track(); return input ? await input : 0;',
  'track(); return (0, input ? (0, await input) : input);',
  'track(); try { return input ? await input : input; } finally {}',
  'track(); { track("inner"); return input ? await input : input; }',
  'track(); try { if (input) return await input; return input; } finally {}',
  '{ track(); if (input) return await input; return input; }',
  'track(); { track("inner"); if (input) return await input; return input; }',
])('does not adopt an already awaited object again for %s', async (body) => {
  const { run, events } = compile(body, undefined, true);
  let reads = 0;

  const value = {
    get then() {
      if (++reads > 2) {
        throw new Error('extra adoption');
      }

      return undefined;
    },
  };

  const p = Promise.resolve(value);
  const result = await run(p);
  expect(result).toBe(value);
  expect(reads).toBe(2);

  if (body.includes('inner')) {
    expect(events).toStrictEqual([
      'task',
      'inner',
      ['inner', p, null],
      ['inner', value, false],
      ['task', value, false],
    ]);
  } else {
    expect(events).toStrictEqual(['task', ['task', p, null], ['task', value, false]]);
  }
});

describe.each([false, true])('asyncContext = %p', (asyncContext) => {
  it('finishes synchronously for a sequence ending in a primitive', async () => {
    const { run, events } = compile(
      'track(); return (events.push("prefix"), 42);',
      undefined,
      asyncContext,
    );

    const pending = run();
    expect(events).toStrictEqual(['task', 'prefix', ['task', 42, false]]);
    await expect(pending).resolves.toBe(42);
  });

  it.each([
    { op: '||', left: 0, takeRight: true },
    { op: '||', left: 7, takeRight: false },
    { op: '&&', left: 0, takeRight: false },
    { op: '&&', left: 7, takeRight: true },
    { op: '??', left: 0, takeRight: false },
    { op: '??', left: null, takeRight: true },
  ])(
    'evaluates each selected operand once for $left $op promise',
    async ({ op, left, takeRight }) => {
      const { run, events } = compile(
        `track(); return (await input.left) ${op} input.right;`,
        undefined,
        asyncContext,
      );

      const first = Promise.resolve(left);
      const second = Promise.resolve(42);

      const input = {
        get left() {
          events.push('left');

          return first;
        },
        get right() {
          events.push('right');

          return second;
        },
      };

      const expected = takeRight ? 42 : left;
      await expect(run(input)).resolves.toBe(expected);
      expect(events).toStrictEqual([
        'task',
        'left',
        ...(asyncContext ? [['task', first, null]] : []),
        ...(takeRight ? ['right'] : []),
        ...(takeRight && asyncContext ? [['task', second, null]] : []),
        ['task', expected, false],
      ]);
    },
  );

  it('adopts a short-circuited promise after finally and outside the user catch', async () => {
    const { run, events } = compile(
      `track();
       try { return input || await 1; }
       catch { return 0; }
       finally { events.push('release'); }`,
      undefined,
      asyncContext,
    );

    const error = new Error('rejected');
    const p = Promise.reject(error);
    await expect(run(p)).rejects.toBe(error);
    expect(events).toStrictEqual([
      'task',
      'release',
      ...(asyncContext ? [['task', p, null]] : []),
      ['task', error, true],
    ]);
  });

  it('settles only the selected leaf of a deep conditional with logical returns', async () => {
    const expr = Array.from({ length: 32 }, (_, i) => `input.key === ${i} ? input.other : `).join(
      '',
    );

    const { run, events } = compile(
      `track(); return ${expr}((await input.first) ?? input.fallback);`,
      undefined,
      asyncContext,
    );

    const first = Promise.resolve(null);
    const fallback = Promise.resolve(42);
    const other = Promise.resolve(7);
    await expect(run({ key: 31, first, fallback, other })).resolves.toBe(7);
    await expect(run({ key: 32, first, fallback, other })).resolves.toBe(42);
    expect(events).toStrictEqual([
      'task',
      ...(asyncContext ? [['task', other, null]] : []),
      ['task', 7, false],
      'task',
      ...(asyncContext
        ? [
            ['task', first, null],
            ['task', fallback, null],
          ]
        : []),
      ['task', 42, false],
    ]);
  });

  it.each(['using', 'await using'])(
    'disposes %s before adopting a pending return',
    async (kind) => {
      const { run, events } = compile(
        `track(); ${kind} handle = input.resource; return input.promise;`,
        undefined,
        asyncContext,
      );

      let release = () => {};

      const promise = new Promise((resolve) => {
        release = () => resolve(42);
      });

      const resource = {
        [kind === 'using' ? Symbol.dispose : Symbol.asyncDispose]() {
          events.push('disposed');
          release();
        },
      };

      const result = run({ resource, promise });
      expect(events.slice(0, 2)).toStrictEqual(['task', 'disposed']);
      await expect(result).resolves.toBe(42);
      expect(events).toStrictEqual([
        'task',
        'disposed',
        ...(asyncContext ? [['task', promise, null]] : []),
        ['task', 42, false],
      ]);
    },
  );

  it('keeps the unawaited conditional branch outside the user catch', async () => {
    const { run, events } = compile(
      'track(); try { return (events.push("test"), input.direct ? input.p : await input.p); } catch { return 0; }',
      undefined,
      asyncContext,
    );

    const p = Promise.reject('failed');
    await expect(run({ direct: true, p })).rejects.toBe('failed');
    await expect(run({ direct: false, p })).resolves.toBe(0);
    expect(events.filter((event) => event === 'test')).toHaveLength(2);
  });
});
