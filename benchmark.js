const { transformSync } = require('@babel/core');
const { performance } = require('perf_hooks');
const plugin = require('./dist').default;

/**
 * Measure complete Babel transforms, including parsing and code generation.
 * @param {string} label
 * @param {string[]} functions
 * @param {boolean} [asyncContext]
 */
function benchmark(label, functions, asyncContext = false) {
  /** @type {import('@babel/core').TransformOptions} */
  const options = {
    babelrc: false,
    configFile: false,
    compact: true,
    parserOpts: { plugins: ['jsx'] },
    plugins: [[plugin, { functionName: 'track', moduleName: 'tracker', asyncContext }]],
  };

  const source = `import {track} from 'tracker';\n${functions.join('\n')}`;

  const compile = () =>
    /** @type {import('@babel/core').BabelFileResult} */ (transformSync(source, options)).code;

  for (let i = 0; i < 5; i += 1) {
    compile();
  }

  const times = Array.from({ length: 21 }, () => {
    const start = performance.now();
    compile();

    return performance.now() - start;
  }).sort((a, b) => a - b);

  console.log(
    `${label}: ${times[10].toFixed(2)} ms median, ${Buffer.byteLength(
      compile() || 'compilation error',
    )} bytes`,
  );
}

for (const [size, interval] of [
  [200, 50],
  [200, 1],
  [800, 1],
]) {
  const components = Array.from(
    { length: size },
    (_, i) =>
      `function View${i}(props) {
       ${i % interval === 0 ? 'track();' : ''}
       if (!props.visible) { return null; }
       return <span>{props.name}</span>;
     }`,
  );

  benchmark(`${size / interval}/${size} tracked`, components);
}

for (const [label, body] of [
  ['promise return', `track(); ${'if (p.ready) p.step();'.repeat(8)} return p;`],
  ['eight awaits', `track(); ${'await p.step();'.repeat(8)} return p;`],
  ['three trackers', `track(); track(); track(); ${'await p;'.repeat(15)}`],
  ['nested for-await', 'track(); { track(); for await (const x of p) await x; }'],
]) {
  const tasks = Array.from({ length: 100 }, (_, i) => `async function task${i}(p) { ${body} }`);
  benchmark(`100 asyncContext functions, ${label}`, tasks, true);
}
