# One mint in a Node suite

Fish & Chips Island needs an ampersand on the chart and `&amp;` in the exported SVG.
[The tests](charts.mjs) start from the same chart. The label test uses plain
`node:test`. The export test uses a mint and prints a diagnostic after each phase.

From the repository's `javascript/` directory with dependencies installed, run

```sh
npm run build
npx playwright install chromium
node --test --test-reporter=spec examples/node-test/charts.mjs
node --test --test-name-pattern=export examples/node-test/charts.mjs
```

To try the file in a separate scratch project, use Node 22 or later, the
standalone `playwright` package with its Chromium installed, and
`@continuous-excellence/testmints-js`. The file uses neither Playwright Test
nor Vitest. The executor comes from the package root. The `/node` entry point
reads saved runs.

## Why validate before execution?

Suppose setup opens a session and the author spells `teardown` as `tearDown`.
An object stored in a variable can pass TypeScript's checks because teardown
is optional. Passing it straight to `executeDefinition` could leave the
session open even though the test passes.

Use a plain object and keep `validateDefinition` in the [local helper](charts.mjs).
It catches the [misspelling](../../test/core.test.ts) before setup runs.
The check for unknown keys misses methods on a class prototype. If your runner
collects tests before running them, you can validate at collection time
and reuse the returned definition for each attempt.

## What does Node see?

Change `&#38;` to `and` in the chart and rerun the filtered command.
Look for the actual SVG, the expected pattern and the assertion in `verify`.
The optional `sink` shows which phases passed, failed or were skipped and
how long they took. Remove it if you only need Node's result. These local
diagnostics don't create a saved run for `testmints inspect`.

Return the execution promise all the way to `test()`. Otherwise Node can
mark the export successful and close the browser while the mint is using it.

## Who closes the browser?

The suite opens a browser and closes it when the suite ends. Each test opens
its own page. Node closes the label test's page through `t.after`. The export
test uses `scope.using` to close its page even if loading the chart fails.
When export and release both reject, Node's spec reporter can show both
errors in the resulting `AggregateError`.

Cancellation needs an extra step. Node can start after hooks as soon as it
aborts the test. The local `runMint` waits there for the same execution
promise so the page can close before the suite closes the browser. Node can
report just the abort even when the teardown diagnostic says `failed`.

The [helper](charts.mjs) pairs `t.signal` with `cancellation: "respect-runner"`.
If Node cancels while setup loads the chart, Testmints waits for setup,
skips the export and closes the page. The hook keeps the shared browser
alive for that cleanup. Work already in progress must still respond
to cancellation or have its own bound. A call that ignores the signal and
never settles can leave the hook waiting forever. If the worker is killed,
cleanup may never run.
