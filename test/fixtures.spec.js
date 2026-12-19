import { beforeAll, describe, expect, it } from '@jest/globals';
import path from 'path';
import fs from 'fs';
import { transformFileSync, transformSync } from '@babel/core';
import { format as prettierFormat } from '@prettier/sync';
import plugin from '../src';

/** @typedef {import('@babel/core').NodePath<import('@babel/types').Scopable>} ScopablePath */
/** @typedef {import('@babel/core').NodePath<import('@babel/types').Program>} ProgramPath */
/** @typedef {import('@babel/core').PluginObj} PluginObj */
/** @typedef {{ kind: string, references: string[], writes: string[] }} BindingSnapshot */
/** @typedef {{ type: string, bindings: Record<string, BindingSnapshot> }} ScopeSnapshot */
/** @typedef {{ moduleName: string, functionName: string }} FixtureOptions */
/** @typedef {(string | [string, unknown, boolean])[]} Events */

const config = { configFile: false, babelrc: false };
/** @param {string} source */
const format = (source) => prettierFormat(source, { parser: 'babel' });

// A plugin immediately following the tracker should see the same bindings
// as it would after parsing the expected code from scratch.
/**
 * @param {ScopeSnapshot[]} result
 * @returns {() => PluginObj}
 */
function inspectScopes(result) {
  /** @param {ProgramPath | ScopablePath} path */
  function inspect({ scope, type }) {
    /** @type {Record<string, BindingSnapshot>} */
    const bindings = {};

    for (const [name, binding] of Object.entries(scope.bindings)) {
      bindings[name] = {
        kind: binding.kind,
        references: binding.referencePaths
          .map((ref) => (ref.parentPath ? ref.parentPath.type : ''))
          .sort(),
        writes: binding.constantViolations.map((ref) => ref.type).sort(),
      };
    }

    result.push({ type, bindings });
  }

  return () => ({
    visitor: {
      Program(program) {
        inspect(program);
        program.traverse({ Scopable: inspect });
      },
    },
  });
}

// Execute the actual transformed module. Record both ends of each interval so
// runtime assertions catch missed, reordered and duplicate cleanup calls.
/**
 * @param {string} code
 * @param {FixtureOptions} options
 */
function execute(code, options) {
  /** @type {Events} */
  const events = [];

  const track = (name = 'task') => {
    events.push(name);

    return (/** @type {unknown} */ value, /** @type {boolean} */ isError) => {
      events.push([name, value, isError]);

      return value;
    };
  };

  /** @param {string} name */
  const load = (name) => {
    if (name !== options.moduleName) throw new Error(`Unexpected fixture import: ${name}`);

    return { [options.functionName]: track };
  };

  const compiled = /** @type {import('@babel/core').BabelFileResult} */ (
    transformSync(code, {
      ...config,
      presets: [['@babel/preset-env', { targets: { node: 'current' } }]],
    })
  );

  const output = /** @type {{ run: (...args: unknown[]) => unknown }} */ ({});

  const evaluate = new Function('require', 'exports', /** @type {string} */ (compiled.code));
  evaluate(load, output);

  return { run: output.run, events };
}

/** @type {import('../src').Options} */
const defaultOptions = {
  functionName: 'useTracking',
  moduleName: 'tracker',
};

describe('fixtures', () => {
  const fixturesDir = path.join(__dirname, 'fixtures');
  fs.readdirSync(fixturesDir).forEach((testName) => {
    describe(testName, () => {
      /** @param {string} name */
      const file = (name) => path.join(fixturesDir, testName, name);
      const optionsPath = file('options.js');

      const { options } = fs.existsSync(optionsPath)
        ? /** @type {{ options: FixtureOptions }} */ (require(optionsPath))
        : { options: defaultOptions };

      /** @type {ScopeSnapshot[]} */
      const scopes = [];

      const transform = () => {
        const result = /** @type {import('@babel/core').BabelFileResult} */ (
          transformFileSync(file('actual.js'), {
            ...config,
            plugins: /** @type {import('@babel/core').PluginItem[]} */ ([
              [plugin, options],
              inspectScopes(scopes),
            ]),
          })
        );

        return /** @type {string} */ (result.code);
      };

      if (fs.existsSync(file('error.txt'))) {
        it('reports the expected error', () => {
          expect(transform).toThrow(fs.readFileSync(file('error.txt'), 'utf8').trim());
        });

        return;
      }

      /** @type {string} */
      let actual;
      beforeAll(() => {
        actual = transform();
      });

      it('generates the expected code', () => {
        /** @type {ScopeSnapshot[]} */
        const expectedScopes = [];

        const expected = /** @type {import('@babel/core').BabelFileResult} */ (
          transformFileSync(file('expected.js'), {
            ...config,
            plugins: [inspectScopes(expectedScopes)],
          })
        );

        expect(scopes).toEqual(expectedScopes);
        expect(format(actual)).toBe(format(/** @type {string} */ (expected.code)));
      });

      if (fs.existsSync(file('runtime.js'))) {
        it('preserves runtime behavior', async () => {
          const verify =
            /** @type {{ default: (ctx: ReturnType<typeof execute>) => Promise<void> | void }} */ (
              require(file('runtime.js'))
            ).default;

          await verify(execute(actual, options));
        });
      }
    });
  });
});
