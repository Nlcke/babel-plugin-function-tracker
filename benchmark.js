const { transformSync } = require('@babel/core');
const { performance } = require('perf_hooks');
const plugin = require('./dist').default;

/** @type {import('@babel/core').TransformOptions} */
const options = {
  babelrc: false,
  configFile: false,
  compact: true,
  parserOpts: { plugins: ['jsx'] },
  plugins: [[plugin, { functionName: 'track', moduleName: 'tracker' }]],
};

// Measure complete Babel transforms, including parsing and code generation.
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

  const source = `import {track} from 'tracker';\n${components.join('\n')}`;

  const compile = () =>
    /** @type {import('@babel/core').BabelFileResult} */ (transformSync(source, options)).code;

  for (let i = 0; i < 5; i += 1) compile();

  const times = Array.from({ length: 21 }, () => {
    const start = performance.now();
    compile();

    return performance.now() - start;
  }).sort((a, b) => a - b);

  console.log(
    `${size / interval}/${size} tracked: ${times[10].toFixed(2)} ms median, ${Buffer.byteLength(
      compile() || 'compilation error',
    )} bytes`,
  );
}
