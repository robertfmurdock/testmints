# Testmints

> **Status: incubating and experimental. Do not integrate Testmints into a project at this time.**
> Its API, behavior, artifact format, package availability, and release policy may change or be
> withdrawn without compatibility guarantees.

In [Kotlin, JavaScript and TypeScript](https://github.com/robertfmurdock/testmints#readme),
TestMints lets you follow an input from setup to verification.

Here a member needs the lookup to preserve the `+` in their email address.
Try replacing `%2B` in `setup` with a literal `+`. The query parser in `exercise`
will turn it into a space, and `verify` will show you the wrong address.

```ts
import { expect, test } from "vitest";
import { mint } from "@continuous-excellence/testmints-js/vitest";

test(
	"a member lookup decodes %2B as a plus sign in an email address",
	mint({
		setup: () => "email=ada%2Breports%40example.test",
		exercise: (query) => new URLSearchParams(query).get("email"),
		verify: (email) => expect(email).toBe("ada+reports@example.test"),
	}),
);
```

The [Vitest examples](https://github.com/robertfmurdock/testmints/blob/master/javascript/test/mint.test.ts)
go from this lookup to opening a report. The
[Playwright examples](https://github.com/robertfmurdock/testmints/blob/master/javascript/test/playwright.primary.spec.ts)
show how to download one.
Both use `scope.using()` to keep the file readable through verification.
[Who cleans up if setup fails?](https://github.com/robertfmurdock/testmints#automatic-context-cleanup)

The npm package `@continuous-excellence/testmints-js` supplies a runner-independent executor,
Vitest and Playwright Test adapters, and opt-in local phase streams. Keep your usual assertions.
Cancellation depends on the runner. Task groups and other adapters are unavailable.

The executor, the `/node` reader and the `testmints` CLI work without a
runner. For `/vitest`, install `vitest`. For `/playwright` and its reporter,
install `@playwright/test`. The runners are [optional peers](https://github.com/robertfmurdock/testmints/blob/master/javascript/package.json).
If your suite already drives a browser with the standalone `playwright`
library, you can keep using it without adding Playwright Test.

Vitest’s `mint` validates the complete definition at collection time, keeping the
`test` or `it` call visible to test explorers and source scanners. When an explicit callback is
clearer—for example, in a parameterized test—use `runMint(definition, context)` inside the Vitest
callback instead.

The adapters offer `createMint({ shared })` for lazy preparation shared by a configured mint
instance. Name configured functions for their purpose, such as `authenticatedMint` or
`workspaceMint`. A support module that provides one configured function can export it as `mint`
when the module path names its purpose. See [test templates](https://github.com/robertfmurdock/testmints/blob/master/javascript/docs/template-design.md) for examples
and lifecycle details.

## One mint in a Node suite

On the chart, the label reads Fish & Chips Island. In the exported SVG,
the ampersand needs to become `&amp;`. The [node:test example](https://github.com/robertfmurdock/testmints/blob/master/javascript/examples/node-test/README.md)
checks the label in a plain test and the export in a mint. Node owns the
shared browser. Each test owns a page.

The example returns the executor's promise to Node and prints phase diagnostics.
It also shows why a cancellation hook waits for cleanup. Use the package root
for execution and `/node` for [reading saved runs](#read-saved-runs-from-node).

## Respect runner cancellation

**Deprecated in 12.x** — continuing into another ordinary phase after the
runner cancels an attempt. Existing calls keep their behavior through 12.x.
In 13.0 the executor will respect runner cancellation by default. You can
opt in now and leave the setting in place when you upgrade.

Suppose a timeout expires while setup opens a map. Setup may finish opening
the page. With the opt-in, Testmints skips export and verification, runs
teardown with the page and releases it. If the timeout arrives while an
export is already running, Testmints waits for the returned work to settle.
Inside a callback, [check the signal before a side effect](https://github.com/robertfmurdock/testmints/blob/master/javascript/test/cancellation.test.ts)
with `signal.throwIfAborted()` or pass the signal to an operation that supports it.

For Vitest, configure the project once in `vitest.config.ts`. This applies
to `mint`, `runMint` and templates created with `createMint`.

```ts
import { defineConfig } from "vitest/config";
import { testmintsVitest } from "@continuous-excellence/testmints-js/vitest";

export default defineConfig({
	plugins: [
		testmintsVitest({ cancellation: "respect-runner", reporting: false }),
	],
});
```

If you already use the plugin to record runs, add only
`cancellation: "respect-runner"` to its options. Reporting stays enabled.
For a custom runner, pass the same option alongside the runner's `signal`
to `executeDefinition`, as in the [Node example](https://github.com/robertfmurdock/testmints/blob/master/javascript/examples/node-test/charts.mjs).

**Testing cancellation in your application?** Give the save operation its
own `AbortController`. Cancel the save and verify that the draft survived.
Keep the runner's signal for the lifetime of the test itself.

The executor checks for cancellation through the end of cleanup, before
it reports the attempt result. If an active callback fails, its error comes
first. Otherwise a cancelled attempt rejects with the runner's abort reason.
Cleanup uses a fresh signal and any cleanup errors follow in an `AggregateError`.
An ignored signal cannot stop a pending promise. A runner that kills its worker
can prevent cleanup altogether. Playwright Test supplies no cooperative signal.

## Local phase artifacts with Vitest

Enable the Node/Vitest reporting plugin in `vitest.config.ts`. Existing `mint` callbacks need no
per-test configuration.

```ts
import { defineConfig } from "vitest/config";
import { testmintsVitest } from "@continuous-excellence/testmints-js/vitest";

export default defineConfig({
	plugins: [testmintsVitest()],
});
```

Each Vitest process writes a run directory under `.testmints/` (or the supplied `outputDir`). Each
worker appends only to its own NDJSON file. The run manifest records whether reporting completed;
reporting problems are visible but never turn a test pass into a failure or prevent cleanup.

Inspect a completed run with the package command:

```sh
testmints inspect .testmints/run-…
```

```text
a member can save their display name — FAILED [attempt …] [test …]
  setup        41 ms  passed
  exercise    184 ms  passed
  verify        2 ms  failed — expected "Ada", received "Grace"
  teardown     18 ms  passed
```

Playwright results appear with their attempts, including failures before a phase attachment
was saved. Vitest and older recordings can supply results without attempt IDs. The inspector
lists those separately by test ID, even when several results share a title.

A complete run exits 0 when the runner reports success, even if an earlier attempt failed.
Failed or incomplete runs exit 1. A timeout can leave incomplete artifacts even when a retry
passes. For older runs without a final verdict, any recorded failure yields exit 1.

The Vitest reporter records Testmints phase boundaries and does not inspect assertion libraries,
capture arbitrary data, or promise cancellation beyond the runner signal passed to active phases.

Resources acquired through `scope.using()` survive verification and are released in reverse order,
including after a failed setup, exercise, or verification.

```ts
test(
	"a member can save their display name",
	mint({
		setup: async ({ scope }) => ({
			account: await scope.using(
				"temporary account",
				createAccount,
				deleteAccount,
			),
			displayName: "Ada",
		}),
		exercise: ({ account, displayName }) =>
			updateProfile(account.id, { displayName }),
		verify: (profile, { displayName }) =>
			expect(profile.displayName).toBe(displayName),
	}),
);
```

## Playwright Test

Playwright support exposes the same four phases as native `test.step` entries and can write the
same inspectable local artifacts. Playwright requires fixture names to be visibly destructured in
the test callback; Testmints phases close over those runner-owned fixtures:

```ts
import { expect, test as base } from "@playwright/test";
import { mint } from "@continuous-excellence/testmints-js/playwright";

const test = base.extend<{ greeting: string }>({
	greeting: async ({}, use) => use("Hello"),
});
test("a visitor sees a greeting", ({ page, greeting }) =>
	mint({
		setup: async () => {
			await page.setContent(`<main>${greeting}</main>`);
			return page.getByRole("main");
		},
		exercise: (main) => main.textContent(),
		verify: (content) => expect(content).toBe(greeting),
	}));
```

`mint` validates as the Playwright test begins. The implicit-return arrow keeps its promise visible
to the runner. Playwright does not provide a public cancellation signal; Testmints therefore
preserves its hard timeout and can only run cleanup when the runner returns control to the callback.
If a phase never settles, a hard timeout or runner interruption can stop the worker before Testmints
runs teardown or releases owned resources. The reporter marks those runs incomplete and preserves
the runner outcome; `testmints inspect` shows the failure even when no phase stream was attached.

Add the reporter to `playwright.config.ts` to aggregate attached phase streams under `.testmints`:

```ts
import { defineConfig } from "@playwright/test";

export default defineConfig({
	reporter: [
		["list"],
		["@continuous-excellence/testmints-js/playwright/reporter"],
	],
});
```

Try the [Playwright dashboard example](https://github.com/robertfmurdock/testmints/blob/master/javascript/examples/activity/README.md) to compare request starts
and board renders alongside saved phase durations.

### When should the warning stop the journey?

In [Cape of Lost Saves](https://github.com/robertfmurdock/testmints/blob/master/javascript/test/journey.spec.ts),
the browser refuses to save a map. The map maker needs to see a warning before
exporting that same map as XML. The plain Playwright test checks the warning
before it clicks Export. If the warning is wrong, the test stops there.

Suppose one exercise collected the warning text and then awaited the download.
If the download failed, verification would never run. The first clue would be
lost. Keep the two actions and their checks in order when that order matters.

## Read saved runs from Node

Use the same reader as `testmints inspect` in a standalone TypeScript script. Reading a directory
doesn't start Vitest or Playwright.

```ts
import { readRun } from "@continuous-excellence/testmints-js/node";

const run = await readRun(".testmints/run-…");
for (const diagnostic of run.diagnostics) console.error(diagnostic);
for (const attempt of run.attempts) {
	const verify = attempt.phases.find((phase) => phase.phase === "verify");
	console.log(
		attempt.title,
		attempt.attemptId,
		attempt.status,
		verify?.status,
		verify?.durationMs,
	);
}
```

Each attempt includes its ordered events, completed or skipped phases, and explicitly matched
runner results. Runner-only attempts have no phases or producer ID. Results without an attempt
ID stay in `run.testResults`. A failed hook can therefore appear on the test even when its
Testmints phases passed.

Check both `run.failed` and `run.incomplete` to reproduce the inspector's exit decision.
An unreadable or unsupported manifest rejects the call. Damaged event streams leave valid
records available with diagnostics. An interrupted phase has no end record or measured duration.

The [reader tests](https://github.com/robertfmurdock/testmints/blob/master/javascript/test/read-run.test.ts) show how to find a verification time, identify a retry,
and recognize an interrupted attempt. The [ranking example](https://github.com/robertfmurdock/testmints/blob/master/javascript/examples/rank.mts)
sorts passing attempts by verification time, fastest first. It refuses incomplete runs and
excludes tests with an unattributed failure.

### How often did tests start a server?

Suppose your app has a dashboard where members download reports. To test a
download in a browser, you start a local dashboard server during setup. Your
test helper `launchDashboard` starts the server and returns an object with a
`close()` method.

With reporting enabled, `await scope.using("dashboard", launchDashboard, d => d.close())`
records startup and shutdown separately. Use the `run` from `readRun` above to count
successful launches per attempt and see how long each server took to stop.

```ts
if (run.incomplete) throw new Error("Resource counts may be incomplete");
for (const attempt of run.attempts) {
	const dashboards = attempt.resources.filter(
		(resource) =>
			resource.label === "dashboard" &&
			resource.acquisition?.status === "passed",
	);
	console.log(attempt.title, attempt.attemptId, dashboards.length);
	for (const { resourceId, acquisition, release } of dashboards) {
		console.log(
			resourceId,
			acquisition?.durationMs,
			release?.status,
			release?.durationMs,
		);
	}
}
```

Resource IDs are local to the attempt. Labels can repeat. Overlapping acquisitions
can finish in either order, so their elapsed times can add up to more than setup.
Follow `resource.start` and `resource.end` in `attempt.events` for execution order.
Cleanup runs in reverse registration order. A failed acquisition has no release.
A deferred callback has only a release. An unknown outcome has no duration, and
missing shutdown evidence alone cannot establish a leak.

Only attempt scopes report individual resources. See [shared preparation](https://github.com/robertfmurdock/testmints/blob/master/javascript/docs/template-design.md#how-many-times-did-we-sign-in)
to separate initializer time from each attempt’s wait. Resources created outside
the scope are invisible. Older recordings still load with an empty resource
list, so check that the recording version of Testmints supports resource events
before interpreting an empty list as zero launches.

**Labels are visible in saved reports.** Use stable names without credentials.
Resource events omit callback arguments, return values and error details. Keep
secrets out of test titles and thrown messages too, as phase and runner failures
can include them.

### Did setup get cheaper?

The [comparison example](https://github.com/robertfmurdock/testmints/blob/master/javascript/examples/compare.mts)
puts every phase beside the setup change. Copy it into your project and edit it to suit. Node 22.18
and later can run it without compiling.

```sh
node compare.mts --before .testmints/run-… --after .testmints/run-…
```

It prints JSON, starting with what changed in the workload. Tests can be added, removed or
impossible to compare. The rest are ranked by setup change, largest saving first.

Check `total.deltaMs` before celebrating. In the [Gradle board example](https://github.com/robertfmurdock/testmints/blob/master/plugins/mint-logs-plugin/README.md#where-did-the-wait-go),
the wait just moved. In the [Vitest comparison tests](https://github.com/robertfmurdock/testmints/blob/master/javascript/test/compare.test.ts),
refreshing the build status saves 700 ms in setup but costs an extra 900 ms in exercise.
The test now takes 200 ms longer across its phases.

- **Matching** uses the full title, including the file, which must appear once in every run.
  Tests that share a title are listed under `notCompared`, because nothing shows which is which.
  Titles leave out the Vitest project name, so compare runs of the same projects. (Recordings made
  before Testmints added the file to Vitest runner results omit it for plain and skipped tests.)
- **Retries** are never compared. A test needs exactly one attempt, passing and timed, in every
  run. Skips, failures, interrupted attempts and tests without phase timings are listed with their
  outcomes.
- **Incomplete runs** come first, with their diagnostics. A test missing from one is `unknown`,
  because the recording may have stopped before reaching it.
- **Elapsed time** is always `unknown`. `summedWork` adds up the phases of the compared tests.
  When tests overlap, that sum can rise while the run finishes sooner. Time the runner's process
  to find out how long someone waited.

Repeat `--before` and `--after` to compare several runs by median and range. Changes are in
milliseconds because a phase that started at zero has no meaningful percentage. The script sets
no budget.

## Versions

This package shares the [TestMints release version](https://github.com/robertfmurdock/testmints).
The first changed package after 0.0.20 jumps to the root version. Pins and 0.0.x ranges
will need an explicit update to cross that gap. Kotlin-only releases skip npm, so a missing
version between two npm releases is normal.

## Development

From the checkout root, `./gradlew :javascript:check` provisions the pinned Node and npm versions and installs Chromium.
For direct use here, run `npm ci` and `npx playwright install chromium` first.

`npm run check` runs formatting/lint checks, type fixtures, and the test suite.

Start with the [shared testing guide](https://github.com/robertfmurdock/testmints/blob/master/agents.d/context/TESTING.md)
and [package conventions](https://github.com/robertfmurdock/testmints/blob/master/javascript/docs/project-philosophy.md). The
[library direction log](https://github.com/robertfmurdock/testmints/blob/master/javascript/docs/library-direction.md) captures longer-term design questions that are
not current commitments. Maintainers can follow the [publishing guide](https://github.com/robertfmurdock/testmints/blob/master/javascript/docs/publishing.md) for the
shared release and retry procedure.
