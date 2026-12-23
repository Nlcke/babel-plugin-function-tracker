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

| Option         | Type      | Default  | Description                                                       |
| -------------- | --------- | -------- | ----------------------------------------------------------------- |
| `functionName` | `string`  | Required | Local identifier of the imported tracker function.                |
| `moduleName`   | `string`  | Required | Exact import source for the tracker.                              |
| `asyncContext` | `boolean` | `false`  | Notify the active tracker when async execution suspends.          |

### Supported Import Styles

Use a named or default import with the configured local `functionName` and `moduleName`.

```ts
import { track } from './tracker';
import { createTracker as track } from './tracker';
import track from './tracker';
import { default as track } from './tracker';
```

> **Note:** Type-only imports (`import type { track } ...`), shadowed local variables/parameters
> named `track`, and non-statement calls (such as `const x = track()` or `if (track())`) are
> intentionally ignored.
> A namespace import such as `import * as track from './tracker'` creates a module namespace
> object. Calling it as `track()` throws a `TypeError` in native ES modules.

---

## Cleanup Callback Contract

Your tracker function may accept any arguments. By default it must return a synchronous cleanup
function with this signature.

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
3. **One start = one cleanup.** Each successful start in an instrumented block gets one final
   cleanup. Multiple trackers in the same block close in reverse (LIFO) order. On return or
   throw, each cleanup passes its result to the next one with the same boolean flag. For
   `track('a'); track('b'); return 3;`, if B doubles the value and A adds one, the caller gets
   `7`. A cleanup cannot turn a `break` or `continue` into a return.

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

By default, `async` functions use the same synchronous tracker and cleanup signature.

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

### Preserving async context

Set `asyncContext: true` when your tracker needs to manage context across suspension points,
for example on React Native without `AsyncLocalStorage`. The callback then accepts a third flag value.

```ts
type EndTracking = <T>(value: T, isError: boolean | null) => T;
```

Handle `isError === null` separately. It signals a suspension and may occur multiple times before
the single final call with `false` or `true`. Keep the tracker open. Your runtime is responsible for
capturing and restoring context, including when several calls overlap.

| Source inside a tracked async function | Generated expression with `asyncContext: true` |
| --- | --- |
| `await p` | `await _end(p, null)` |
| `for await (const x of xs)` | `for await (const x of _end(xs, null))` |
| Inline `return p` or `return await p` | `return _end(await _end(p, null), false)` |

The callback must return the value to await or the iterable to consume. A runtime that wraps
an iterable should preserve its iterator cleanup behavior. The plugin wraps the iterable once
per loop. The most recently started tracker receives each suspension. Earlier trackers still
receive their final calls in reverse order.

### Top-level await in ES modules

Place a marker before a top-level `await` or `for await...of` to track the rest of the module.
Module-level blocks can also have their own markers.

```js
import { track } from './tracker';

track('settings');
export const settings = await loadSettings();
export let theme = settings.theme;
export function changeTheme(value) {
  theme = value;
}
```

The plugin keeps imports and exports at module scope and guards initializer evaluation in
source order. Named exports remain live. For flat `let` and `const` object patterns with static
keys, each binding initializes before the next property is read. With arrays, nested patterns,
computed keys or rest properties, a getter or default may see a binding initialized too early
or too late. Use separate declarations when initialization order matters for those patterns.

A successful module calls `end(undefined, false)`. On an uncaught error or rejection, active
trackers receive `end(error, true)` in reverse order. The importer receives the error returned
by the last cleanup. Return the error unchanged to preserve its identity.

If no top-level suspension follows the first direct marker, direct module markers are left
alone. Otherwise all direct markers from that point are tracked, including those after the
last suspension. A nested block with `await using` counts as a suspension. With
`asyncContext: true`, explicit awaits and async loops receive suspension notifications.
Implicit resource disposal does not generate a separate `null` notification.

Use an ESM runtime or bundler that supports top-level await. For registration and disposal
errors to reach cleanup, put the marker and the `using` or `await using` declaration together
in a block. Direct module resource declarations register outside the guard and dispose after
module cleanup. A direct `await using` declaration alone does not activate module tracking.

### Key Async Behaviors

- **Fulfilled vs. rejected returns:** If the returned promise resolves, cleanup receives
  `(resolvedValue, false)`. If it rejects, cleanup receives `(rejectionReason, true)` and the
  rejection is rethrown.
- **Preserves `return p` vs. `return await p` inside `try/catch`:** If you write
  `try { return fetchUser(id); } catch { ... }`, a rejection still escapes the local `catch` (just
  like standard JavaScript) and is reported as an error to the tracker.
- **Return timing.** A function-level tracker waits for user `finally` blocks inside its scope
  before settling an unawaited return. Observing a bare async return can add an await turn.
  A stateful `then` getter, a proxy, or a native promise with an overridden `then` can change
  the outcome.
- **Nested async blocks.** A marker inside a nested block can start settling a return before
  an enclosing `finally`, iterator close, or disposal runs. An override can leave a rejected
  helper promise unhandled. Put the marker outside those constructs to track the final outcome.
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

- **Loops, resources and `finally` blocks.** A tracker enclosing a `for...of`, `for await...of`,
  resource block, or `try / finally` observes the outcome after iterator close, disposal, or
  the finalizer. A marker inside the loop body tracks only that iteration's block.
- **Direct eval.** Direct `eval` can see generated local names such as `_end` and `_v`.
  Code that relies on those names being unbound can behave differently after instrumentation.
- **Nested functions:** `return` statements inside nested functions, arrow functions, or callbacks
  do not prematurely close an outer function's tracker.
- **Unsupported syntax:**
  - Generator functions (`function*` and `async function*`) are not supported and will throw a
    compile-time error.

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
