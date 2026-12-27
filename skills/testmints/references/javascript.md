# JavaScript and TypeScript Testmints

Use the project's existing runner and version of `@continuous-excellence/testmints-js`. The library is incubating. Follow its [README](https://github.com/robertfmurdock/testmints/tree/master/javascript#readme) for current integration status and examples.

## Register the test and return its work

- In Vitest, keep the runner's `test` or `it` call visible and pass `mint({ setup, exercise, verify })` from `@continuous-excellence/testmints-js/vitest` as its callback. Where an explicit callback is clearer, such as a parameterized test, call `runMint(definition, context)` inside that callback and return or await it.
- In Playwright Test, destructure runner fixtures in the test callback, close over them in the phase definitions, and return or await `mint(definition)` from `@continuous-excellence/testmints-js/playwright`.
- Return or await asynchronous work from the phase that owns it. Exercise receives the setup value, and verify receives the exercise result. Keep assertions in the project's existing assertion library.

## Give resources an owner

- Pair acquisition with cleanup using `scope.using(name, acquire, release)`. Scoped resources remain available through verification and release in reverse acquisition order after phase failures. Use `scope.defer()` for cleanup without a corresponding acquisition.
- Keep runner-owned fixtures and shared restoration in the runner's lifecycle. Use `createMint({ shared })` when multiple tests need the same lazy preparation. Keep scenario inputs and the subject action visible in each test.
- Cleanup depends on the runner letting the mint unwind. Playwright's hard timeout or worker interruption can end the test before teardown runs.
