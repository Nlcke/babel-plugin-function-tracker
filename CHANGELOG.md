# Changelog

All notable changes to this project will be documented in this file.

The format is based on [Keep a Changelog](https://keepachangelog.com), and this project adheres to
[Semantic Versioning](https://semver.org).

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
