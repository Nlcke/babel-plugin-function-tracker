# Changelog

All notable changes to this project will be documented in this file.

The format is based on [Keep a Changelog](https://keepachangelog.com), and this project adheres to
[Semantic Versioning](https://semver.org).

## 4.0.1 - 2026-12-23

### Fixed

- Deferred cleanup now preserves transformed return values and thrown errors. Multiple trackers pass
  each final result to the next cleanup in reverse order, including for async returns.
- Module errors and rejections propagate to the importer after all active cleanup callbacks have
  applied their transformations.
- Flat module `let` and `const` object patterns with static keys now initialize bindings in property
  order, preserving the temporal dead zone and visibility to getters and defaults.
- A nested `await using` declaration now activates a preceding module marker even when there is no
  explicit `await` expression or `for await...of` loop.

### Documentation

- Clarified callable tracker imports, cleanup composition, module activation and resource lifetimes,
  and limitations of async returns, complex destructuring and direct `eval`.

## 4.0.0 - 2026-12-22

### Breaking Changes

- **Module-level tracking:** The plugin now instruments standalone tracker calls at module scope
  when a top-level `await` or `for await...of` follows. Version 3 left these calls untouched. If you
  use such a call, make sure it returns a synchronous cleanup function. Calls with no subsequent
  top-level suspension remain unchanged.

### Added

- **Top-level await in ES modules:** Tracked blocks can now span top-level `await` and
  `for await...of`. Module tracking preserves live exports and initialization order. Cleanup
  receives `end(undefined, false)` on success or `end(error, true)` on an uncaught error or
  rejection.
- **Optional async context tracking:** Set `asyncContext: true` to notify the most recently started
  active tracker before an await or once per `for await...of` loop. When `isError` is `null`, return
  the value or iterable and keep the tracker open until the final boolean flag. With the default
  setting (`false`), callbacks still receive only boolean flags.

### Fixed

- **Async return timing:** Avoids redundant awaits in logical, conditional, and sequence
  expressions, including returns wrapped in parentheses or TypeScript and Flow type casts.
- **Promise rejection handling:** Preserves the distinction between `return promise` and
  `return await promise` inside `try...catch` and runs `finally` blocks and resource disposal before
  settling unawaited returns.

## 3.0.0 - 2026-12-19

### Migration Guide (from 2.x)

Update your cleanup callback to accept the second `isError` boolean parameter instead of assuming
every call with an argument is a return or checking `instanceof Error`:

```js
// Before (2.x)
function track() {
  return (result) => {
    // Could not distinguish `throw undefined` from `return`
    cleanup(result);
  };
}

// After (3.0.0)
function track() {
  return (result, isError) => {
    if (isError) {
      handleError(result);
    } else {
      handleSuccess(result);
    }
    return result;
  };
}
```

### Breaking Changes

- **Explicit `isError` flag in cleanup callbacks:** Cleanup functions now always receive two
  arguments—`end(value, false)` on normal completion and `end(error, true)` on uncaught exceptions
  or rejected promises (previously errors were passed as `end(error)` without a second flag, making
  thrown `undefined` or falsy values indistinguishable from normal returns).
- **Strict plugin option validation:** Throws immediately at initialization if `functionName` or
  `moduleName` options are missing or not strings.
- **Disallowed unsupported control flow:** Throws a compile-time Babel code-frame error when
  tracking is placed inside generator functions (`function*` / `async function*`) or spans across
  top-level `await` / `for await...of`.

### Added

- **Async function & promise settlement tracking:** Automatically awaits returned promises and
  thenables in `async` functions before invoking `end(resolved, false)` or `end(rejected, true)`,
  including full support for Babel's `async`-to-generator lowering (`@babel/preset-env`).
- **Fast-path inline instrumentation:** Emits minimal
  `try { ... } catch (e) { throw end(e, true); }` wrappers for simple synchronous and top-level
  `async` functions without allocating temporary state variables or `finally` blocks.
- **Multiple & nested trackers per block:** Supports multiple sequential or conditional tracking
  calls within the same block, closing active trackers in strict LIFO (reverse) order and skipping
  unreached trackers or trackers whose start call throws.
- **Full control-flow & resource cleanup safety:** Properly tracks exits through
  `try / catch / finally`, `for...of`, `for await...of`, explicit resource management (`using` /
  `await using`), and labeled `break` / `continue` statements—preserving pending return values
  across `finally` blocks and handling overriding returns or exceptions.
- **Hoisted function & `var` preservation:** Keeps duplicate `FunctionDeclaration` and `var`
  redeclarations valid when moving function bodies into `try` blocks.
- **TypeScript declarations:** Ships generated `.d.ts` type definitions alongside strict `checkJs`
  validation.

### Fixed

- **Nested function isolation:** Prevents `return` statements inside nested functions, arrow
  functions, or callbacks from falsely triggering the outer function's cleanup callback when
  tracking starts inside an inner block (`if`, `try`, loops).
- **Anonymous function name preservation:** Avoids inadvertently assigning the generated temporary
  variable name (`_v`) to returned anonymous arrow functions, function expressions, or class
  expressions.
- **Type-only imports & shadowed bindings:** Ignores `import type` declarations/specifiers, shadowed
  local parameters/variables, and non-statement tracker calls (`if (track())`, callbacks).
- **Scope & identifier hygiene:** Crawls program scopes after instrumentation so downstream Babel
  plugins observe accurate binding references, constant violations, and safe UID collision
  avoidance.

## 2.0.0 - 2024-11-22

### Changed

- Switched binding discovery to `binding.referencePaths` for more reliable import tracking and
  nested block instrumentation.

## 1.0.0 - 2024-11-21

### Added

- Initial release supporting basic synchronous function block instrumentation via
  `ImportDeclaration` traversal.
