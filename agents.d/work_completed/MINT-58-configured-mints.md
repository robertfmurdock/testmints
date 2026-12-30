# MINT-58 — Share configured mint construction across runners

## Goal

A maintainer can change how a configured mint extends a template or
registers disposal in one place. Users keep the same calls and inference.

## Flow

Give a member a shared login, extend it with a fresh workspace and use
the child mint. Vitest registers a callback. Playwright executes in its
active test. Both should use the same binding and disposal rules.

## Constraints and acceptance evidence

- Check the shared behavior with [template examples](../../javascript/test/template-lifecycle.test.ts).
  A child accidentally bound to its parent must lose a visible part of
  the workspace setup and fail the example.
- Keep Vitest collection-time validation and Playwright promise rejection
  observable at their native boundaries. Neither adapter may import the other.
- Compile [existing calls](../../javascript/test/types/inference.ts) including
  explicit type arguments and rejection of async registration. Check the
  emitted declarations and packed consumers with one runner installed.

## Plan

1. Compare [Vitest](../../javascript/src/vitest.ts) and
   [Playwright](../../javascript/src/playwright.ts) with the existing
   template binding. Try sharing construction and the overloads separately.
2. Keep reductions that make each decision easier to find without losing
   inference, diagnostics or compatibility. Retain local declarations if
   sharing them obscures the public contract. Record what another runner
   would still have to implement and test.

## Execution log

- 2026-12-30 — The adapters repeat the same overloads and attach disposal and
  extension to a callable. They differ in when the definition binds and
  what invoking the mint returns.
- Moved the call signatures and construction into a [shared factory](../../javascript/src/configured-mint.ts).
  Each adapter now chooses when to bind both plain and configured
  definitions. Binding happens before Vitest receives a callback and
  inside the async function that returns the Playwright promise.
- In a disposable copy, binding an extension to its parent lost the
  audit page in the [Vitest example](../../javascript/test/template.test.ts).
  Deferring binding until Vitest invoked its callback let a missing
  verify through registration. The existing plain test and a temporary
  configured example both caught it.
- Binding eagerly in the factory made Playwright throw synchronously.
  The plain test still passed. The [strengthened example](../../javascript/test/playwright.primary.spec.ts)
  now requires the configured call to return a rejected promise too.
  Removing the TypeScript suppressions reported the missing verify in
  both calls.
- The emitted createMint declaration now references a callable interface.
  Strict TypeScript accepted assignments between the old and new factory
  types in both directions. Kept distinct checks for inferred and explicit
  registration types. Making the registrar accept any void callback
  defeated both rejections and failed compilation at their directives.
- In isolation, the focused Vitest run passed 28 examples. Playwright
  passed the rejection and sibling disposal examples without retries.
  Temporarily changed the release consumers to extend a member login and
  use the resulting child in the lookup. The offline tarball check
  compiled and ran each adapter with only its own runner installed.
- A fresh reader traced binding failures and inference through the factory
  and adapters. The combined JDK 21 Gradle check passed, including 186
  JavaScript tests. The release rehearsal with version 12.8.5 passed for
  core, Vitest and Playwright in separate projects. No package was published.

## Outcome

Another runner supplies the function that binds a definition and returns
its native result. It needs evidence for when binding errors reach the
runner and how the runner executes the mint. The factory already handles
extension and disposal and supplies their shared types.
