# babel-plugin-function-tracker

Automatically tracks the execution and outcome of synchronous and `async` functions from a marker
call until the block exits.

When the tracked block finishes—via `return`, fallthrough, `break`/`continue`, `throw`, or a settled
`Promise`—the plugin passes the result (or thrown error) and an `isError` flag through your cleanup
callback. Ideal for automatic dependency tracking in React/state managers, performance profiling,
transaction tracing, and transparent result/error interception.

---

## Installation

Install the plugin as a development dependency:

```bash
npm install -D babel-plugin-function-tracker
```

Add it to your Babel configuration (`babel.config.js` or `.babelrc.js`) with the required
`functionName` and `moduleName` options:

```js
module.exports = {
  plugins: [
    [
      'babel-plugin-function-tracker',
      {
        functionName: 'track',
        moduleName: './tracker',
      },
    ],
  ],
};
```

---

## Quick Start

### 1. Define a tracker function

Your tracker function is called when tracking starts and must return a **synchronous cleanup
callback** `(value, isError) => value`:

```ts
// ./tracker.ts
export function track(label: string) {
  const start = performance.now();

  return <T>(value: T, isError: boolean): T => {
    const duration = (performance.now() - start).toFixed(2);
    console.log(`[${label}] ${isError ? 'failed' : 'completed'} in ${duration}ms`, value);

    // Pass `value` through (or transform it intentionally)
    return value;
  };
}
```

### 2. Place a marker call inside any function

Import `track` from the configured `moduleName` and call it as a standalone statement:

```ts
import { track } from './tracker';

function computeDiscount(price: number) {
  track('computeDiscount');

  if (price <= 0) {
    throw new Error('Price must be positive');
  }

  return price * 0.9;
}
```

### 3. What Babel generates

The plugin transforms the block so every exit path passes through the cleanup callback:

```js
import { track } from './tracker';

function computeDiscount(price) {
  const _end = track('computeDiscount');
  try {
    if (price <= 0) {
      throw new Error('Price must be positive');
    }

    return _end(price * 0.9, false);
  } catch (_e) {
    throw _end(_e, true);
  }
}
```

---

## Options

Both options are required strings:

| Option         | Type     | Description                                                                  |
| -------------- | -------- | ---------------------------------------------------------------------------- |
| `functionName` | `string` | Local identifier name of the imported tracker function to look for.          |
| `moduleName`   | `string` | Exact import source path/package name where `functionName` is imported from. |

### Supported Import Styles

The plugin recognizes any standard ES import binding matching `functionName` and `moduleName`:

```ts
import { track } from './tracker';
import { createTracker as track } from './tracker';
import track from './tracker';
import { default as track } from './tracker';
import * as track from './tracker';
```

> **Note:** Type-only imports (`import type { track } ...`), shadowed local variables/parameters
> named `track`, and non-statement calls (such as `const x = track()` or `if (track())`) are
> intentionally ignored.

---

## Cleanup Callback Contract

Your tracker function may accept any arguments, and must return a synchronous cleanup function
matching:

```ts
type EndTracking = <T>(value: T, isError: boolean) => T;
```

### Rules for Cleanup Callbacks

1. **Return the outcome (`return value`):** The compiled code uses the return value of
   `end(value, false)` as the function's return value (and `throw end(error, true)` when
   rethrowing).
   - For **transparent observation** (profiling, dependency tracking), return `value` unchanged.
   - For **middleware-style interception**, you may intentionally transform `value`—for example,
     wrapping a returned React element, deduplicating object references for memoization, freezing
     objects in development, or normalizing thrown errors when `isError` is `true`.
2. **Never throw inside the cleanup callback.** Throwing inside cleanup can bypass outer trackers or
   replace the original exception.
3. **One start = one cleanup.** Every reached `track()` call gets exactly one cleanup invocation
   when its enclosing block exits. Multiple trackers in the same block close in reverse (LIFO)
   order.

| How the tracked block exits                        | Cleanup invocation      |
| -------------------------------------------------- | ----------------------- |
| `return result`                                    | `end(result, false)`    |
| Fallthrough, bare `return`, `break`, or `continue` | `end(undefined, false)` |
| `throw reason` escaping the block                  | `end(reason, true)`     |
| `async` function resolving to `result`             | `end(result, false)`    |
| `async` function rejecting with `reason`           | `end(reason, true)`     |

The `isError` boolean reliably distinguishes returning an `Error` instance (`end(err, false)`) from
throwing one (`end(err, true)`), even if the thrown value is `undefined`.

---

## Async Functions

`async` functions use the exact same synchronous tracker and cleanup signature—no special async
tracker is needed:

```js
import { track } from './tracker';

async function loadUser(id) {
  track('loadUser');
  return fetchUser(id);
}
```

Babel compiles this to wait for the returned promise before reporting the outcome:

```js
import { track } from './tracker';

async function loadUser(id) {
  const _end = track('loadUser');
  try {
    return _end(await fetchUser(id), false);
  } catch (_e) {
    throw _end(_e, true);
  }
}
```

### Key Async Behaviors

- **Fulfilled vs. rejected returns:** If the returned promise resolves, cleanup receives
  `(resolvedValue, false)`. If it rejects, cleanup receives `(rejectionReason, true)` and the
  rejection is rethrown.
- **Preserves `return p` vs. `return await p` inside `try/catch`:** If you write
  `try { return fetchUser(id); } catch { ... }`, a rejection still escapes the local `catch` (just
  like standard JavaScript) and is reported as an error to the tracker.
- **User `finally` runs first:** Any user-written `finally` block completes before the tracker
  observes a returned promise.
- **Supports Babel async lowering:** Works both with native `async`/`await` and when compiled down
  to generators via `@babel/preset-env`.
- **Concurrent invocations:** Each invocation gets its own isolated cleanup closure. If your tracker
  collects dependencies across `await` points (for example via `AsyncLocalStorage`), your runtime is
  responsible for isolating state per async execution context.

---

## React Usage (Automatic Dependency Tracking)

When building a reactive state manager for React, configure the plugin to inject a hook (such as
`useTrack`) at the start of components:

1. **Collect reads per render attempt:** Start a fresh dependency set when `useTrack()` is called,
   and stop collecting when the cleanup function runs.
2. **Commit subscriptions in `useLayoutEffect` / `useSyncExternalStore`:** React may abort,
   double-invoke (Strict Mode), or suspend a render (`use(promise)`). Only subscribe when React
   actually commits the render.
3. **Suspense & Error Boundaries work out of the box:** Because the plugin rethrows whatever the
   component throws after running cleanup, React's `<Suspense>` and Error Boundaries receive the
   original promise or error untouched.

---

## Control Flow & Limitations

- **Loops & `finally` blocks:** If a `return` occurs inside a `for...of`, `for await...of`, `using`
  block, or `try / finally`, the plugin ensures iterators close and `finally` blocks execute before
  reporting the final outcome. If a `finally` block overrides a `return` (or throws), cleanup
  receives the new overriding outcome.
- **Nested functions:** `return` statements inside nested functions, arrow functions, or callbacks
  do not prematurely close an outer function's tracker.
- **Unsupported syntax:**
  - Generator functions (`function*` and `async function*`) are not supported and will throw a
    compile-time error.
  - Module-level blocks cannot track across top-level `await` or `for await...of`.

---

## Upgrading from 2.x to 3.0.0

1. **Update cleanup signature to `(value, isError)`:**
   ```js
   // Before (2.x)
   function track() {
     return (value) => {
       finish(value);
     };
   }

   // After (3.0.0)
   function track() {
     return (value, isError) => {
       finish(value, isError);
       return value; // Required!
     };
   }
   ```
2. **Ensure cleanup returns `value`:** In 3.0.0, `return expr` is rewritten to
   `return _end(expr, false)`, so omitting `return value` inside cleanup will cause tracked
   functions to return `undefined`.

---

## Development

- **Run all tests (fixtures, runtime, async, and React DOM):**
  ```bash
  npm test
  ```
- **Run a single fixture test:**
  ```bash
  npx jest test/fixtures.spec.js -t async-return
  ```
- **Run linter, typecheck (`checkJs`), and build:**
  ```bash
  npm run lint && npm run typecheck && npm run build
  ```
- **Run compilation benchmark:**
  ```bash
  npm run benchmark
  ```

### Adding Fixture Tests

Each folder under `test/fixtures/` represents a test case with:

- `actual.js` — input source code
- `expected.js` — expected transformed output (or `error.txt` for expected compile-time errors)
- `options.js` (optional) — plugin configuration (`{ options: { functionName, moduleName } }`)
- `runtime.js` (optional) — exports default async function verify({ run, events }) to assert runtime
  execution behavior
