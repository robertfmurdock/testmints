# Why is a finished board still updating?

Run from the repository root with dependencies and Playwright Chromium installed.
Each invocation writes a new run. Pass the individual run directory to the query.

```sh
npm run build
npx playwright test -c examples/activity/playwright.config.ts
ACTIVITY=off npx playwright test -c examples/activity/playwright.config.ts
ls -dt .testmints/run-*
node examples/activity/show.mts .testmints/run-…
```

The [dashboard](dashboard.pw.ts) marks the build finished on click. Exercise waits for
the finish request to start. Verification releases its response and waits for both
polls to finish. All three boards still show Finished. Teardown clears the board with one render.

| Board                             | Exercise requests | Exercise renders | Verify requests | Verify renders |
| --------------------------------- | ----------------: | ---------------: | --------------: | -------------: |
| Quiet                             |                 1 |                1 |               2 |              0 |
| Active                            |                 1 |                1 |               2 |              2 |
| Active with a failed initial read |                 1 |                1 |               2 |        missing |

The [query](query.ts) keeps each phase's recorded milliseconds. With observation off,
both counts read `missing`. Neither run installs routes or changes browser caching.
The difference between boards suggests where to investigate. A timer, another task
or work started earlier could produce activity in the same window. Proving cause
would require following the operation or changing one suspected cause and rerunning.

## Use this pattern locally

Use the [fixture](fixture.ts)'s `test` and take `mint` alongside `page`. Keep the same
definition in both modes. Supply a cumulative render counter in the page, or adapt
`readBoard` to your application's commit counter. Use one mint per test and one
document throughout measurement. Navigation can reset the counter without detection.

- A page request counts once when Playwright delivers its start during a callback.
  Listener removal runs even on assertion failure. Requests between callbacks, in
  other pages or during scoped releases are outside the window.
- Renders are the difference between two reads around that callback. Either read
  can fail or time out after 250 ms. That leaves only this counter missing. The
  deadline bounds waiting for asynchronous reads. It cannot cancel evaluation or
  preempt synchronous work. Use read-only probes.
- The recorded duration includes phase-start reporting, Playwright step overhead,
  the callback and both reads. Teardown duration also includes scoped cleanup.
  The fixture attaches samples after the mint returns. Attachment and reporter
  writes are outside phase durations. Allow headroom in the runner timeout.
- The [reporter](reporter.ts) saves native status and numeric samples next to the
  run, keyed by test ID and retry. Activity files omit request details and assertion
  data. Normal runner artifacts can still contain errors. Read trusted local runs.
  A skipped phase has no observation window. A timeout or interruption can leave an
  attempt without phases. Keep the incomplete-run warning even if some counts survive.

The adapter owns its sink and phase executor. This example relies on its internal
`TESTMINTS_PLAYWRIGHT_RUN` directory and attempt naming convention. Keep it local.
Revisit public hooks if callers need to observe scoped releases, use configured
mints transparently or share a stable integration across adapter versions.
