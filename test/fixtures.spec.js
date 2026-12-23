import { beforeAll, describe, expect, it } from '@jest/globals';
import path from 'path';
import fs from 'fs';
import { transformFileSync, transformSync, types } from '@babel/core';
import { format as prettierFormat } from '@prettier/sync';
import plugin from '../src';

/** @typedef {import('@babel/core').NodePath<import('@babel/types').Scopable>} ScopablePath */
/** @typedef {import('@babel/core').NodePath<import('@babel/types').Program>} ProgramPath */
/** @typedef {import('@babel/core').PluginObj} PluginObj */
/** @typedef {{ kind: string, references: string[], writes: string[] }} BindingSnapshot */
/** @typedef {{ type: string, bindings: Record<string, BindingSnapshot> }} ScopeSnapshot */
/** @typedef {import('../src').Options} FixtureOptions */
/** @typedef {(string | [string, unknown, boolean | null])[]} Events */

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

  /**
   * @param {string} [name]
   * @param {(value: unknown) => unknown} [map]
   */
  const track = (name = 'task', map) => {
    events.push(name);

    return (/** @type {unknown} */ value, /** @type {boolean | null} */ isError) => {
      events.push([name, value, isError]);

      return map && isError !== null ? map(value) : value;
    };
  };

  /** @param {string} name */
  const load = (name) => {
    if (name !== options.moduleName) {
      throw new Error(`Unexpected fixture import: ${name}`);
    }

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

      const transform = (settings = options) => {
        /** @type {ScopeSnapshot[]} */
        const scopes = [];

        const result = /** @type {import('@babel/core').BabelFileResult} */ (
          transformFileSync(file('actual.js'), {
            ...config,
            ast: true,
            plugins: /** @type {import('@babel/core').PluginItem[]} */ ([
              [plugin, settings],
              inspectScopes(scopes),
            ]),
          })
        );

        return { ast: result.ast, code: /** @type {string} */ (result.code), scopes };
      };

      if (fs.existsSync(file('error.txt'))) {
        it('reports the expected error', () => {
          const error = fs.readFileSync(file('error.txt'), 'utf8').trim();
          expect(transform).toThrow(error);

          if (options.asyncContext === undefined) {
            expect(() => transform({ ...options, asyncContext: false })).toThrow(error);
          }
        });

        return;
      }

      /** @type {ReturnType<typeof transform>} */
      let actual;
      beforeAll(() => {
        actual = transform();
      });

      if (options.asyncContext === undefined) {
        it('preserves the default AST, code and scopes with asyncContext disabled', () => {
          expect(transform({ ...options, asyncContext: false })).toStrictEqual(actual);
        });
      }

      if (options.asyncContext) {
        it('gives each generated identifier its own AST node', () => {
          const seen = new Set();

          if (!actual.ast) {
            throw new Error('Missing transformed AST');
          }

          types.traverseFast(actual.ast, (node) => {
            if (!types.isIdentifier(node) || !node.name.startsWith('_')) {
              return;
            }

            expect(seen.has(node)).toBe(false);
            seen.add(node);
          });
          expect(seen.size).toBeGreaterThan(0);
        });
      }

      it('generates the expected code', () => {
        /** @type {ScopeSnapshot[]} */
        const expectedScopes = [];

        const expected = /** @type {import('@babel/core').BabelFileResult} */ (
          transformFileSync(file('expected.js'), {
            ...config,
            plugins: [inspectScopes(expectedScopes)],
          })
        );

        expect(actual.scopes).toEqual(expectedScopes);
        expect(format(actual.code)).toBe(format(/** @type {string} */ (expected.code)));
      });

      if (fs.existsSync(file('runtime.js'))) {
        it('preserves runtime behavior', async () => {
          const verify =
            /** @type {{ default: (ctx: ReturnType<typeof execute>) => Promise<void> | void }} */ (
              require(file('runtime.js'))
            ).default;

          await verify(execute(actual.code, options));
        });
      }
    });
  });
});
