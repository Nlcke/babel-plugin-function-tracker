import { expect, it } from '@jest/globals';
import { transformSync, types } from '@babel/core';
import plugin from '../src';

/** @typedef {(string | number | [string | number, unknown, boolean] | unknown)[]} Events */
/** @typedef {import('@babel/core').PluginObj} PluginObj */

const options = { moduleName: 'tracker', functionName: 'track' };

const config = {
  configFile: false,
  babelrc: false,
  plugins: /** @type {import('@babel/core').PluginItem[]} */ ([[plugin, options]]),
  presets: ['@babel/preset-react'],
};

const source = "import { track } from 'tracker';";

/**
 * @param {string} code
 * @param {string} [filename]
 * @returns {string}
 */
function compile(code, filename = 'component.jsx') {
  const result = /** @type {import('@babel/core').BabelFileResult} */ (
    transformSync(code, { ...config, filename })
  );

  return /** @type {string} */ (result.code);
}

/**
 * @param {string} body
 * @param {Events} events
 * @param {Record<string, unknown>} [state]
 * @returns {unknown}
 */
function render(body, events, state = {}) {
  const code = compile(`${source}function View(){${body}}`);

  /** @param {string | number} [name] */
  const track = (name = 'start') => {
    if (name === 'start-failure') {
      throw state.error;
    }

    if (name === 'legacy') {
      return (/** @type {unknown} */ value) => {
        events.push(value);

        return value;
      };
    }

    events.push(name);

    return (/** @type {unknown[]} */ ...args) => {
      events.push([name, ...args]);

      return args[0];
    };
  };

  // Supply the module binding and a minimal JSX runtime.

  const run = new Function(
    'track',
    'events',
    'state',
    'React',
    `${code.slice(code.indexOf('function View'))}\nreturn View();`,
  );

  return run(track, events, state, {
    createElement: (
      /** @type {unknown} */ _type,
      /** @type {unknown} */ _props,
      /** @type {unknown} */ child,
    ) => child,
  });
}

it('instruments every file with a shared Babel config', () => {
  for (const filename of ['a.jsx', 'b.jsx', 'c.jsx']) {
    expect(compile(`${source}function View(){track()}`, filename)).toContain('_end(void 0, false)');
  }
});

it('keeps lexical bindings, nested functions and the original start position', () => {
  /** @type {Events} */
  const events = [];
  expect(
    render(
      `
    const read = () => { return name; };
    events.push('before');
    track();
    const name = state.name;
    return <span>{read()}</span>;
  `,
      events,
      { name: 'Ada' },
    ),
  ).toBe('Ada');
  expect(events).toEqual(['before', 'start', ['start', 'Ada', false]]);
});

it('closes nested trackers in reverse order on early return', () => {
  /** @type {Events} */
  const events = [];
  expect(render("track('a'); track('b'); if(true){track('c');return 42;}", events)).toBe(42);
  expect(events).toEqual(['a', 'b', 'c', ['c', 42, false], ['b', 42, false], ['a', 42, false]]);
});

it('skips unreached calls and closes on labeled continue and break', () => {
  /** @type {Events} */
  const events = [];
  render(
    `
    outer: for(let i=0;i<3;i++){
      if (i===0) continue;
      track(i);
      if (i===1) continue outer;
      break outer;
    }
    return;
    track();
  `,
    events,
  );
  expect(events).toEqual([1, [1, undefined, false], 2, [2, undefined, false]]);
});

it('waits for user finally and observes the overriding return', () => {
  /** @type {Events} */
  const events = [];
  expect(render("track(); try{return 1}finally{events.push('read');return 2}", events)).toBe(2);
  expect(events).toEqual(['start', 'read', ['start', 2, false]]);
});

it('rethrows the original Suspense promise after cleanup', () => {
  /** @type {Events} */
  const events = [];
  const promise = Promise.resolve();

  /** @type {unknown} */
  let thrown;

  try {
    render('track(); throw state.promise;', events, { promise });
  } catch (error) {
    thrown = error;
  }

  expect(thrown).toBe(promise);
  expect(/** @type {[unknown, unknown, boolean]} */ (events[1])[2]).toBe(true);
  expect(/** @type {[unknown, unknown, boolean]} */ (events[1])[1]).toBe(promise);
  expect(events).toHaveLength(2);
});

it('closes multiple trackers in reverse order when the body throws', () => {
  /** @type {Events} */
  const events = [];
  const error = new Error('body');
  expect(() => render("track(); track('inner'); throw state.error", events, { error })).toThrow(
    error,
  );
  expect(events).toEqual(['start', 'inner', ['inner', error, true], ['start', error, true]]);
});

it.each([
  "import 'tracker'; import {track} from 'other'; function f(){track()}",
  `${source}function f(track){ track() }`,
  `${source}function f(){ register(track); if(track()){} return track() }`,
])('ignores unrelated bindings and non-statement calls in %s', (code) => {
  expect(compile(code)).not.toContain('catch');
});

it.each(['function*', 'async function*'])('rejects suspended tracking in %s', (kind) => {
  expect(() => compile(`${source + kind} f(){track()}`)).toThrow(/generator/);
});

it('discards a return canceled by break in finally', () => {
  /** @type {Events} */
  const events = [];
  expect(render('while(true){track(); try{return 1}finally{break}}', events)).toBeUndefined();
  expect(events).toEqual(['start', ['start', undefined, false]]);
});

it('preserves pending returns across a normally completing finally', () => {
  /** @type {Events} */
  const events = [];
  expect(render("track(); try{return 1}finally{events.push('read')}", events)).toBe(1);
  expect(events).toEqual(['start', 'read', ['start', 1, false]]);
});

it('preserves anonymous function names and ignores returns in callbacks', () => {
  /** @type {Events} */
  const events = [];
  const callback = /** @type {() => number} */ (render('track(); return () => {return 1}', events));
  expect(callback.name).toBe('');
  expect(callback()).toBe(1);
  expect(events).toEqual(['start', ['start', callback, false]]);
});

it.each([undefined, null, false, 0, '', new Error('render')])(
  'distinguishes throwing %p from returning the same value',
  (value) => {
    /** @type {Events} */
    const events = [];
    expect(render('track(); return state.value;', events, { value })).toBe(value);
    expect(events).toStrictEqual(['start', ['start', value, false]]);

    /** @type {Events} */
    const failures = [];

    /** @type {unknown[]} */
    const caught = [];

    try {
      render('track(); throw state.value;', failures, { value });
    } catch (error) {
      caught.push(error);
    }

    expect(caught).toHaveLength(1);
    expect(caught[0]).toBe(value);
    expect(failures).toStrictEqual(['start', ['start', value, true]]);
    expect(/** @type {[unknown, unknown, boolean]} */ (failures[1])[1]).toBe(value);
  },
);

it('reports failure only to trackers whose block the error escapes', () => {
  /** @type {Events} */
  const events = [];
  const error = new Error('inner');
  expect(
    render("track(); try{track('inner'); throw state.error;}catch{ return 1; }", events, { error }),
  ).toBe(1);
  expect(events).toEqual(['start', 'inner', ['inner', error, true], ['start', 1, false]]);
});

it('reports the final outcome when finally suppresses an exception', () => {
  /** @type {Events} */
  const events = [];
  expect(render('track(); try{throw 1}finally{return 2}', events)).toBe(2);
  expect(events).toEqual(['start', ['start', 2, false]]);
});

it('reports an exception from finally that overrides a return', () => {
  /** @type {Events} */
  const events = [];
  const error = new Error('finally');
  expect(() =>
    render('track(); try{return 1}finally{throw state.error}', events, { error }),
  ).toThrow(error);
  expect(events).toEqual(['start', ['start', error, true]]);
});

it('emits direct cleanup calls for a simple ternary return', () => {
  const code = compile(`${source}function f(x){track(); return x ? a() : b()}`);
  expect(code).toContain('return _end(x ? a() : b(), false)');
  expect(code).toContain('throw _end(_e, true)');
  expect(code).not.toMatch(/\b_(?:v|err)\d*\b|finally/);
});

it.each([
  'track(); var get; function get(){return 2} return get()',
  'track(); return get(); function get(){return 1} function get(){return 2}',
  'track(); function get(){return count} var get; const count=2; return get()',
])('preserves hoisted function bindings in %s', (body) => {
  /** @type {Events} */
  const events = [];
  expect(render(body, events)).toBe(2);
  expect(events).toEqual(['start', ['start', 2, false]]);
});

it('keeps tracker arguments in their original lexical scope', () => {
  /** @type {Events} */
  const events = [];
  expect(render('track(get()); function get(){return "name"} return 2', events)).toBe(2);
  expect(events).toEqual(['name', ['name', 2, false]]);
});

it('allows await before tracking or inside a separate async function', () => {
  expect(compile(`${source}{await read(); track(); async function f(){await read()}}`)).toContain(
    'finally',
  );
});

it('diagnoses missing options', () => {
  expect(() =>
    transformSync(source, {
      ...config,
      plugins: /** @type {import('@babel/core').PluginItem[]} */ ([[plugin]]),
    }),
  ).toThrow(/"functionName" must be a string/);
});

it('diagnoses invalid option "functionName"', () => {
  expect(() =>
    transformSync(source, {
      ...config,
      plugins: /** @type {import('@babel/core').PluginItem[]} */ ([
        [plugin, { functionName: {}, moduleName: 'moduleName' }],
      ]),
    }),
  ).toThrow(/"functionName" must be a string/);
});

it('diagnoses invalid option "moduleName"', () => {
  expect(() =>
    transformSync(source, {
      ...config,
      plugins: /** @type {import('@babel/core').PluginItem[]} */ ([
        [plugin, { functionName: 'tracker', moduleName: true }],
      ]),
    }),
  ).toThrow(/"moduleName" must be a string/);
});

it('diagnoses invalid option "asyncContext"', () => {
  expect(() =>
    transformSync(source, {
      ...config,
      plugins: /** @type {import('@babel/core').PluginItem[]} */ ([
        [plugin, { functionName: 'tracker', moduleName: 'moduleName', asyncContext: 'available' }],
      ]),
    }),
  ).toThrow(/"asyncContext" must be a boolean or undefined/);
});

it('validates missing options even when called outside Babel', () => {
  const api = { types };
  // @ts-expect-error Both the type and runtime require options.
  expect(() => plugin(api, undefined)).toThrow(/"functionName" must be a string/);
  // @ts-expect-error A function name alone is insufficient.
  expect(() => plugin(api, { functionName: 'track' })).toThrow(/"moduleName" must be a string/);
});

it.each(['available', 1, null])('rejects asyncContext = %p', (asyncContext) => {
  // @ts-expect-error These inputs must also be rejected by the public Options type.
  expect(() => plugin({ types }, { ...options, asyncContext })).toThrow(
    /"asyncContext" must be a boolean or undefined/,
  );
});

it.each([true, false, undefined])('accepts asyncContext = %p', (asyncContext) => {
  expect(() => plugin({ types }, { ...options, asyncContext })).not.toThrow();
});

it.each([
  'await p;',
  'for await (const x of xs) {}',
  'await using handle = acquire();',
  'class C { [await p]() {} }',
  'const obj = { [await p]() {} };',
])('supports top-level suspension in a block containing %s', (statement) => {
  for (const asyncContext of [true, false]) {
    const output = transformSync(`${source}{track(); ${statement}}`, {
      ...config,
      plugins: [[plugin, { ...options, asyncContext }]],
    });

    expect(output?.code).toContain('catch');
    expect(output?.code?.match(/, null\)/g) || []).toHaveLength(
      asyncContext && !statement.startsWith('await using') ? 1 : 0,
    );
  }
});

it.each([
  '(await p)',
  '(await p) as object',
  '<object>(await p)',
  '(await p)!',
  '(await p) satisfies object',
  '((await p): Object)',
])('keeps one suspension through %s', (expr) => {
  for (const asyncContext of [true, false]) {
    const output = transformSync(`${source}async function f(p){track();return ${expr}}`, {
      configFile: false,
      babelrc: false,
      parserOpts: {
        createParenthesizedExpressions: true,
        plugins: [expr.includes(':') ? 'flow' : 'typescript'],
      },
      plugins: [[plugin, { ...options, asyncContext }]],
    });

    expect(output?.code?.match(/\bawait\b/g)).toHaveLength(1);
    expect(output?.code?.match(/, null\)/g) || []).toHaveLength(asyncContext ? 1 : 0);
  }
});

it.each(['(42)', '42 as number', '<number>42', '(0, 42) as const', '42 satisfies number'])(
  'does not insert an await for a wrapped primitive in %s',
  (expr) => {
    for (const asyncContext of [false, true]) {
      const output = transformSync(`${source}async function f(){track();return ${expr}}`, {
        configFile: false,
        babelrc: false,
        parserOpts: { createParenthesizedExpressions: true, plugins: ['typescript'] },
        plugins: [[plugin, { ...options, asyncContext }]],
      });

      expect(output?.code).toContain('return _end(');
      expect(output?.code).not.toMatch(/\bawait\b|, null\)/);
    }
  },
);

it('retains the original pending check literal metadata with custom quote settings', () => {
  const output = transformSync(`${source}async function f(p){track();track();return p}`, {
    ...config,
    generatorOpts: { jsescOption: { quotes: 'single' } },
  });

  expect(output?.code).toContain('typeof _v === "object" || typeof _v === "function"');
});

it('only closes successful starts when a later tracker throws', () => {
  /** @type {Events} */
  const events = [];
  const error = new Error('start');
  expect(() => render("track(); track('start-failure');", events, { error })).toThrow(error);
  expect(events).toEqual(['start', ['start', error, true]]);
});

it('reports success when the component handles a failed iterator close', () => {
  /** @type {Events} */
  const events = [];

  const items = {
    *[Symbol.iterator]() {
      try {
        yield 1;
      } finally {
        events.push('closed');
        // eslint-disable-next-line no-unsafe-finally
        throw new Error('close');
      }
    },
  };

  expect(
    render('track(); try{for(const item of state.items) return item;}catch{}', events, { items }),
  ).toBeUndefined();
  expect(events).toEqual(['start', 'closed', ['start', undefined, false]]);
});

it('passes results and errors to a one-argument callback without replacing them', () => {
  /** @type {Events} */
  const events = [];
  const value = { message: 'same reference' };
  const error = new Error('test');
  expect(render("track('legacy'); return state.value", events, { value })).toBe(value);
  expect(() => render("track('legacy'); throw state.error", events, { error })).toThrow(error);
  expect(events[0]).toBe(value);
  expect(events[1]).toBe(error);
});

it.each(['break', 'continue'])(
  'reports normal completion when finally cancels a throw with %s',
  (exit) => {
    /** @type {Events} */
    const events = [];
    render(`for(let i=0;i<1;i++){track(); try{throw 0}finally{${exit}}}`, events);
    expect(events).toStrictEqual(['start', ['start', undefined, false]]);
  },
);

it('preserves a pending outer return when an inner return is canceled', () => {
  /** @type {Events} */
  const events = [];

  const result = render(
    `
    track();
    try { return 42; } finally {
      for (;;) {
        try { return 3; } finally { break; }
      }
    }
  `,
    events,
  );

  expect(result).toBe(42);
  expect(events).toStrictEqual(['start', ['start', 42, false]]);
});

it('observes a promise as a normal return value without waiting for it', () => {
  const value = Promise.resolve(1);

  /** @type {Events} */
  const events = [];
  expect(render('track(); return state.value;', events, { value })).toBe(value);
  expect(/** @type {[unknown, unknown, boolean]} */ (events[1])[1]).toBe(value);
  expect(/** @type {[unknown, unknown, boolean]} */ (events[1])[2]).toBe(false);
});

it.each(['', 'return;', 'if (state.skip) return 1;'])(
  'closes once with undefined on a normal exit from %s',
  (body) => {
    /** @type {Events} */
    const events = [];
    expect(render(`track(); ${body}`, events)).toBeUndefined();
    expect(events).toStrictEqual(['start', ['start', undefined, false]]);
  },
);

it.each([0, 20])(
  'preserves program references and renaming with %i unrelated functions',
  (count) => {
    const unrelated = Array.from(
      { length: count },
      (_, i) => `function other${i}(){return shared}`,
    ).join('\n');

    /** @returns {PluginObj} */
    const check = () => ({
      visitor: {
        Program(program) {
          const shared = program.scope.getBinding('shared');
          expect(shared).toBeDefined();

          if (!shared) {
            return;
          }

          expect(shared.references).toBe(count + 1);
          expect(shared.constantViolations).toHaveLength(2);
          const trackBinding = program.scope.getBinding('track');
          expect(trackBinding).toBeDefined();

          if (trackBinding) {
            expect(trackBinding.references).toBe(2);
          }

          program.scope.rename('shared', 'renamed');
          program.traverse({
            FunctionDeclaration(path) {
              if (!path.node.id || path.node.id.name !== 'read') {
                return;
              }

              const end = path.scope.getBinding('_end');
              expect(end).toBeDefined();

              if (end) {
                expect(end.references).toBe(2);
              }

              expect(path.scope.getOwnBinding('local')).toBeUndefined();
              path.scope.rename('_end', 'finish');
            },
          });
        },
      },
    });

    const result = /** @type {import('@babel/core').BabelFileResult} */ (
      transformSync(
        `${source}
    let shared = 1;
    function read(){track(); const local=2; shared = local; return shared}
    function write(){track(); shared=3;}
    ${unrelated}`,
        {
          ...config,
          plugins: /** @type {import('@babel/core').PluginItem[]} */ ([...config.plugins, check]),
        },
      )
    );

    expect(result.code).toContain('return finish(renamed, false)');
    expect(result.code).not.toMatch(/\bshared\b/);
  },
);

it('reserves generated names across global, nested and local collisions per file', () => {
  const input = `${source}
    const _end = 1;
    function a(_e){track(); return _end2}
    function b(){track(); const _end3=2; return _end3}`;

  const output = compile(input, 'one.js');
  expect(output).toContain('const _end4 = track()');
  expect(output).toContain('const _end5 = track()');
  expect(output).toContain('catch (_e2)');
  expect(compile(input, 'two.js')).toBe(output);
});
