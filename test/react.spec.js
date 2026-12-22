/** @jest-environment jsdom */

import { afterEach, beforeEach, expect, it, jest } from '@jest/globals';
import { transformSync } from '@babel/core';
import React, { act, Component } from 'react';
import { createRoot } from 'react-dom/client';
import plugin from '../src';

/** @typedef {import('react-dom/client').Root} Root */
/** @typedef {{ field: string, problem?: unknown }} ViewProps */

/** @type {Root} */
let root;

/** @type {HTMLDivElement} */
let container;

/** @type {jest.Mock<(error: unknown) => void>} */
let caught;

const testGlobal = /** @type {{ IS_REACT_ACT_ENVIRONMENT?: boolean }} */ (globalThis);

beforeEach(() => {
  testGlobal.IS_REACT_ACT_ENVIRONMENT = true;
  container = document.createElement('div');
  caught = jest.fn();
  root = createRoot(container, { onCaughtError: caught });
});

afterEach(() => {
  act(() => root.unmount());
  delete testGlobal.IS_REACT_ACT_ENVIRONMENT;
});

// Test-only tracker. Each render collects independently and only a committed
// render publishes its reads. The plugin owns the start/end pairing.
function setup() {
  const committed = /** @type {Map<string, Set<string | symbol>>} */ (new Map());

  const finish =
    /** @type {jest.Mock<(name: string, value: unknown, isError: boolean) => void>} */ (jest.fn());

  /** @type {Set<string | symbol> | undefined} */
  let active;

  const useTracking = jest.fn((/** @type {string} */ name = 'parent') => {
    const previous = active;
    const reads = /** @type {Set<string | symbol>} */ (new Set());
    React.useLayoutEffect(() => {
      committed.set(name, reads);

      return () => {
        committed.delete(name);
      };
    });
    active = reads;

    return jest.fn((/** @type {unknown} */ value, /** @type {boolean} */ isError) => {
      active = previous;
      finish(name, value, isError);

      return value;
    });
  });

  const state = new Proxy(
    {},
    {
      get(_target, key) {
        if (active) {
          active.add(key);
        }

        return key;
      },
    },
  );

  const compiled = /** @type {import('@babel/core').BabelFileResult} */ (
    transformSync(
      `
    import {useTracking} from 'tracker';
    const Child = React.memo(function Child({field, problem}) {
      useTracking('child');
      const text = state[field];
      if (problem) throw problem;
      return <span>{text}</span>;
    });
    export function View(props) {
      useTracking();
      return <div>{state.title}<Child {...props}/></div>;
    }
  `,
      {
        configFile: false,
        babelrc: false,
        plugins: [[plugin, { moduleName: 'tracker', functionName: 'useTracking' }]],
        presets: [['@babel/preset-env', { targets: { node: 'current' } }], '@babel/preset-react'],
      },
    )
  );

  const { code } = /** @type {{ code: string }} */ (compiled);
  const output = /** @type {{ View: React.ComponentType<ViewProps> }} */ ({});

  const load = new Function('require', 'exports', 'React', 'state', code);
  load(() => ({ useTracking }), output, React, state);

  const checkBalance = () => {
    expect(active).toBeUndefined();
    // React can invoke a component outside a render to construct a diagnostic stack.
    // Only calls that actually returned a cleanup function started tracking.
    const successful = useTracking.mock.results.filter(({ type }) => type === 'return');
    expect(finish).toHaveBeenCalledTimes(successful.length);

    for (const { value } of successful) {
      expect(/** @type {jest.Mock} */ (value)).toHaveBeenCalledTimes(1);
    }
  };

  return { View: output.View, committed, finish, checkBalance };
}

it('balances Strict Mode attempts and isolates memoized child dependencies through unmount', () => {
  const { View, committed, finish, checkBalance } = setup();

  /** @param {string} field */
  const render = (field) =>
    act(() => {
      root.render(
        <React.StrictMode>
          <View field={field} />
        </React.StrictMode>,
      );
    });

  render('first');
  checkBalance();
  expect(committed.get('parent')).toEqual(new Set(['title']));
  expect(committed.get('child')).toEqual(new Set(['first']));
  const childAttempts = () => finish.mock.calls.filter(([name]) => name === 'child').length;
  const initial = childAttempts();
  expect(initial).toBeGreaterThan(1);
  render('first');
  expect(childAttempts()).toBe(initial);
  render('second');
  expect(committed.get('child')).toEqual(new Set(['second']));
  expect(finish).toHaveBeenCalledWith('child', expect.objectContaining({ type: 'span' }), false);
  act(() => root.render(null));
  expect(committed.size).toBe(0);
  checkBalance();
});

it('keeps the previous commit when a transition suspends and is abandoned', async () => {
  const { View, committed, finish, checkBalance } = setup();
  const pending = new Promise(() => {});

  /**
   * @param {string} field
   * @param {unknown} [problem]
   */
  const tree = (field, problem) => (
    <React.Suspense fallback="loading">
      <View field={field} problem={problem} />
    </React.Suspense>
  );

  await act(async () => {
    root.render(tree('first'));
  });
  await act(async () => {
    React.startTransition(() => root.render(tree('pending', pending)));
  });
  expect(container.textContent).toBe('titlefirst');
  expect(committed.get('child')).toEqual(new Set(['first']));
  expect(finish.mock.calls.some(([, value, isError]) => isError && value === pending)).toBe(true);
  checkBalance();
  await act(async () => {
    root.render(tree('last'));
  });
  expect(committed.get('child')).toEqual(new Set(['last']));
  checkBalance();
});

it('passes the original exception to cleanup and the React error boundary', () => {
  class Boundary extends Component {
    /** @param {{ children: React.ReactNode }} props */
    constructor(props) {
      super(props);
      this.state = { failed: false };
    }

    static getDerivedStateFromError() {
      return { failed: true };
    }

    /** @override */
    render() {
      const { failed } = this.state;
      const { children } = this.props;

      return failed ? 'recovered' : children;
    }
  }
  const { View, committed, finish, checkBalance } = setup();
  const problem = new Error('render');
  act(() => {
    root.render(
      <Boundary>
        <View field="broken" problem={problem} />
      </Boundary>,
    );
  });
  expect(container.textContent).toBe('recovered');
  expect(caught.mock.calls[0][0]).toBe(problem);
  expect(finish.mock.calls.some(([, value, isError]) => isError && value === problem)).toBe(true);
  expect(committed.size).toBe(0);
  checkBalance();
});
