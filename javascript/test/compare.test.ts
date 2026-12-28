import { basename } from "node:path";
import { afterAll, expect, test, vi } from "vitest";

import { type ComparisonRun, compare } from "../examples/compare.mjs";
import { createMint, mint } from "../src/vitest.js";
import { captureOutcome, failureOf } from "./capture-outcome.js";
import {
	compileComparison,
	damageFirstVerification,
	dropRunnerResults,
	interruptDuringFirstTest,
	recordRepeatedRuns,
	recordRuns,
	savedRun,
	titled,
} from "./comparison.js";
import { recordPlaywrightRun, recordVitestRun } from "./saved-runs.js";

// Compile the CLI against the packed library once for the examples using real runs.
const cliMint = createMint(
	{ shared: ({ scope }) => compileComparison(scope) },
	afterAll,
);

// Some examples record real Vitest or Playwright runs.
vi.setConfig({ testTimeout: 15_000 });

test(
	"tests are ranked from the largest setup saving to the largest setup regression, while phase deltas show time that only moved between phases",
	cliMint({
		setup: async ({ compareScript }, { scope }) => {
			const runs = await recordRuns(scope, {
				before: [
					{ title: "draws a trend", setupMs: 1000, verifyMs: 70 },
					{
						title: "refreshes the build status",
						setupMs: 2000,
						exerciseMs: 20,
						verifyMs: 5,
					},
					{ title: "loads the history", setupMs: 300, verifyMs: 5 },
				],
				after: [
					{ title: "draws a trend", setupMs: 400, verifyMs: 70 },
					{
						title: "refreshes the build status",
						setupMs: 1300,
						exerciseMs: 920,
						verifyMs: 5,
					},
					{ title: "loads the history", setupMs: 1200, verifyMs: 5 },
				],
			});
			return { compareScript, runs };
		},
		exercise: ({ compareScript, runs }) =>
			compareScript("--before", runs.before, "--after", runs.after),
		verify: ({ ranking, summedWork }) => {
			expect(ranking).toMatchObject([
				{
					title: titled("refreshes the build status"),
					setup: { deltaMs: -700 },
					exercise: { deltaMs: 900 },
					total: { deltaMs: 200 },
				},
				{
					title: titled("draws a trend"),
					setup: { deltaMs: -600 },
					exercise: { deltaMs: 0 },
					total: { deltaMs: -600 },
				},
				{
					title: titled("loads the history"),
					setup: { deltaMs: 900 },
					exercise: { deltaMs: 0 },
					total: { deltaMs: 900 },
				},
			]);
			expect(summedWork.deltaMs).toBe(500);
		},
	}),
);

test(
	"every phase is reported and counted in the total, even one that cost nothing before",
	mint({
		setup: () => {
			const title = "exports a file";
			const before = savedRun("before", {
				title,
				setupMs: 100,
				exerciseMs: 20,
				verifyMs: 5,
				teardownMs: 0,
			});
			const after = savedRun("after", {
				title,
				setupMs: 60,
				exerciseMs: 25,
				verifyMs: 8,
				teardownMs: 40,
			});
			return { before, after };
		},
		exercise: ({ before, after }) => compare([before], [after]),
		verify: ({ ranking }) => {
			expect(ranking).toMatchObject([
				{
					setup: { deltaMs: -40 },
					exercise: { deltaMs: 5 },
					verify: { deltaMs: 3 },
					teardown: { before: { medianMs: 0 }, deltaMs: 40 },
					total: { deltaMs: -40 + 5 + 3 + 40 },
				},
			]);
		},
	}),
);

test(
	"repeated runs show a median and range, so one slow run does not decide the result",
	cliMint({
		setup: async ({ compareDirectories }, { scope }) => {
			// Spans a digit boundary so string sorting picks 90, and min/median gaps differ per side.
			const typicalMs = 900;
			const slowMs = 1000;
			const fastMs = 90;
			const run = (setupMs: number) => [
				{
					title: "draws a trend",
					setupMs,
					exerciseMs: 0,
					verifyMs: 70,
					teardownMs: 0,
				},
			];
			const runs = await recordRepeatedRuns(scope, {
				before: [run(typicalMs), run(slowMs), run(fastMs)],
				after: [run(400), run(500)],
			});
			return { compareDirectories, runs, typicalMs, slowMs, fastMs };
		},
		exercise: ({ compareDirectories, runs }) => compareDirectories(runs),
		verify: ({ ranking, summedWork }, { typicalMs, slowMs, fastMs }) => {
			expect(ranking).toMatchObject([
				{
					setup: {
						before: { medianMs: typicalMs, minMs: fastMs, maxMs: slowMs },
						// With two runs, the median is halfway between them.
						after: { medianMs: 450, minMs: 400, maxMs: 500 },
						deltaMs: 450 - typicalMs,
					},
				},
			]);
			// Every repeated run contributes its total, not only the first run.
			expect(summedWork).toMatchObject({
				before: { medianMs: 970, minMs: 160, maxMs: 1070 },
				after: { medianMs: 520, minMs: 470, maxMs: 570 },
				deltaMs: -450,
			});
		},
	}),
);

test(
	"added and removed tests are listed separately, so they do not hide a saving in a test that stayed",
	mint({
		setup: () => {
			const savedMs = 20;
			const trend = { title: "draws a trend", setupMs: 100, verifyMs: 70 };
			const cheap = { title: "prints the board", setupMs: 300, verifyMs: 5 };
			const costly = { title: "shares the board", setupMs: 500, verifyMs: 5 };
			const before = savedRun("before", trend, cheap);
			const after = savedRun(
				"after",
				{ ...trend, setupMs: trend.setupMs - savedMs },
				costly,
			);
			return { before, after, trend, cheap, costly, savedMs };
		},
		exercise: ({ before, after }) => compare([before], [after]),
		verify: (
			{ workload, ranking, summedWork },
			{ trend, cheap, costly, savedMs },
		) => {
			expect(workload.added).toEqual([costly.title]);
			expect(workload.removed).toEqual([cheap.title]);
			expect(ranking).toMatchObject([
				{ title: trend.title, setup: { deltaMs: -savedMs } },
			]);
			expect(summedWork.deltaMs).toBe(-savedMs);
		},
	}),
);

test(
	"renaming a test lists it as removed and added instead of matching part of its title",
	mint({
		setup: () => {
			const oldTitle = "draws a trend";
			const newTitle = "draws a trend quickly";
			const before = savedRun("before", oldTitle);
			const after = savedRun("after", newTitle);
			return { before, after, oldTitle, newTitle };
		},
		exercise: ({ before, after }) => compare([before], [after]),
		verify: ({ workload, ranking }, { oldTitle, newTitle }) => {
			expect(ranking).toEqual([]);
			expect(workload.added).toEqual([newTitle]);
			expect(workload.removed).toEqual([oldTitle]);
			expect(workload.notCompared).toEqual([]);
		},
	}),
);

test(
	"failed and skipped tests added or removed are listed with their outcomes instead of as additions or removals",
	cliMint({
		setup: async ({ compareDirectories }, { scope }) => {
			const kept = "draws a trend";
			const addedSkipped = "exports the history";
			const addedFailed = "refreshes the build status";
			const removedSkipped = "prints the board";
			const removedFailed = "loads the history";
			const runs = await recordRuns(scope, {
				before: [
					kept,
					{ title: removedSkipped, behavior: "is skipped" },
					{ title: removedFailed, behavior: "fails every attempt" },
				],
				after: [
					kept,
					{ title: addedSkipped, behavior: "is skipped" },
					{ title: addedFailed, behavior: "fails every attempt" },
				],
			});
			return {
				compareDirectories,
				runs,
				addedSkipped,
				addedFailed,
				removedSkipped,
				removedFailed,
			};
		},
		exercise: ({ compareDirectories, runs }) => compareDirectories(runs),
		verify: (
			{ workload },
			{ addedSkipped, addedFailed, removedSkipped, removedFailed },
		) => {
			expect(workload.added).toEqual([]);
			expect(workload.removed).toEqual([]);
			expect(workload.notCompared).toMatchObject([
				{
					title: titled(removedFailed),
					reason: "failed in at least one run",
					before: ["failed"],
					after: ["absent"],
				},
				{
					title: titled(removedSkipped),
					reason: "skipped in at least one run",
					before: ["skipped"],
					after: ["absent"],
				},
				{
					title: titled(addedFailed),
					reason: "failed in at least one run",
					before: ["absent"],
					after: ["failed"],
				},
				{
					title: titled(addedSkipped),
					reason: "skipped in at least one run",
					before: ["absent"],
					after: ["skipped"],
				},
			]);
		},
	}),
);

test(
	"inserting a test above another one does not stop it from being compared",
	cliMint({
		setup: async ({ compareDirectories }, { scope }) => {
			const savedMs = 20;
			const trend = { title: "draws a trend", setupMs: 100, verifyMs: 70 };
			const inserted = { title: "shows a count", setupMs: 500, verifyMs: 5 };
			const runs = await recordRuns(scope, {
				before: [trend],
				after: [inserted, { ...trend, setupMs: trend.setupMs - savedMs }],
			});
			return { compareDirectories, runs, trend, inserted, savedMs };
		},
		exercise: ({ compareDirectories, runs }) => compareDirectories(runs),
		verify: ({ workload, ranking }, { trend, inserted, savedMs }) => {
			expect(workload.added).toEqual([titled(inserted.title)]);
			expect(ranking).toMatchObject([
				{ title: titled(trend.title), setup: { deltaMs: -savedMs } },
			]);
		},
	}),
);

test(
	"skipping a test and inserting another above it does not make the skipped one look removed",
	cliMint({
		setup: async ({ compareDirectories }, { scope }) => {
			const skipped = "exports the history";
			const inserted = "shows a count";
			const runs = await recordRuns(scope, {
				before: [skipped],
				after: [inserted, { title: skipped, behavior: "is skipped" }],
			});
			return { compareDirectories, runs, skipped, inserted };
		},
		exercise: ({ compareDirectories, runs }) => compareDirectories(runs),
		verify: ({ workload }, { skipped, inserted }) => {
			expect(workload.removed).toEqual([]);
			expect(workload.added).toEqual([titled(inserted)]);
			expect(workload.notCompared).toMatchObject([
				{
					title: titled(skipped),
					reason: "skipped in at least one run",
					before: ["passed"],
					after: ["skipped"],
				},
			]);
		},
	}),
);

test(
	"a test that now fails or is skipped is listed instead of ranked as a saving",
	cliMint({
		setup: async ({ compareDirectories }, { scope }) => {
			const broken = "names the build owner";
			const disabled = "exports the history";
			const runs = await recordRuns(scope, {
				before: [broken, disabled],
				after: [
					{ title: broken, behavior: "fails every attempt" },
					{ title: disabled, behavior: "is skipped" },
				],
			});
			return { compareDirectories, runs, broken, disabled };
		},
		exercise: ({ compareDirectories, runs }) => compareDirectories(runs),
		verify: ({ workload, ranking }, { broken, disabled }) => {
			expect(ranking).toEqual([]);
			expect(workload.notCompared).toMatchObject([
				{
					title: titled(broken),
					reason: "failed in at least one run",
					before: ["passed"],
					after: ["failed"],
				},
				{
					title: titled(disabled),
					reason: "skipped in at least one run",
					before: ["passed"],
					after: ["skipped"],
				},
			]);
		},
	}),
);

test(
	"a test that retried or lacked timings in any compared run is listed, because every run must be one timed pass",
	cliMint({
		setup: async ({ compareDirectories }, { scope }) => {
			const unreliable = "loads the build status";
			const untimed = "links to the board";
			// Put the retry before and the missing timings after, so either side must be clean.
			const runs = await recordRuns(scope, {
				before: [{ title: unreliable, behavior: "passes on retry" }, untimed],
				after: [unreliable, { title: untimed, behavior: "runs without mint" }],
			});
			return { compareDirectories, runs, unreliable, untimed };
		},
		exercise: ({ compareDirectories, runs }) => compareDirectories(runs),
		verify: ({ workload, ranking }, { unreliable, untimed }) => {
			expect(ranking).toEqual([]);
			expect(workload.notCompared).toMatchObject([
				{
					title: titled(unreliable),
					reason: "retried in at least one run",
					before: ["retried"],
					after: ["passed"],
				},
				{
					title: titled(untimed),
					reason: "lacks phase timings in at least one run",
					before: ["passed"],
					after: ["passed without timings"],
				},
			]);
		},
	}),
);

test(
	"a Playwright test that never passes is failed, while one that recovers is retried",
	cliMint({
		setup: async ({ compareDirectories }, { scope }) => {
			const clean = "exports an invoice";
			const recovers = "invoice cleanup > verifies the invoice";
			const neverPasses = "adds a late fee";
			// In the fixture, exports an invoice passes, invoice cleanup passes on retry,
			// and adds a late fee never passes.
			const run = await recordPlaywrightRun(
				scope,
				"failed",
				"exports an invoice|invoice cleanup|adds a late fee",
			);
			// The outcomes are the subject, so one run can stand on both sides.
			const runs = { before: run, after: run };
			return { compareDirectories, runs, clean, recovers, neverPasses };
		},
		exercise: ({ compareDirectories, runs }) => compareDirectories(runs),
		verify: ({ workload, ranking }, { clean, recovers, neverPasses }) => {
			expect(ranking).toMatchObject([{ title: titled(clean) }]);
			expect(workload.notCompared).toEqual(
				expect.arrayContaining([
					expect.objectContaining({
						title: titled(recovers),
						reason: "retried in at least one run",
						after: ["retried"],
					}),
					expect.objectContaining({
						title: titled(neverPasses),
						reason: "failed in at least one run",
						after: ["failed"],
					}),
				]),
			);
		},
	}),
);

test(
	"a test that failed one attempt and was interrupted on retry is failed, not retried",
	mint({
		setup: () => {
			const broken = "adds a late fee";
			const before = savedRun("before", {
				title: broken,
				attempts: ["failed", "failed"],
				results: ["failed"],
			});
			const after = savedRun("after", {
				title: broken,
				attempts: ["failed", "incomplete"],
				results: [],
			});
			return { before, after, broken };
		},
		exercise: ({ before, after }) => compare([before], [after]),
		verify: ({ workload }, { after, broken }) => {
			expect(workload.incompleteRuns).toMatchObject([
				{ runId: after.manifest.runId },
			]);
			expect(workload.notCompared).toMatchObject([
				{
					title: broken,
					reason: "failed in at least one run",
					before: ["failed"],
					after: ["failed"],
				},
			]);
		},
	}),
);

test(
	"a failed later attempt is failed even when the first attempt was interrupted",
	mint({
		setup: () => {
			const broken = "adds a late fee";
			const before = savedRun("before", broken);
			const after = savedRun("after", {
				title: broken,
				attempts: ["incomplete", "failed"],
				results: [],
			});
			return { before, after, broken };
		},
		exercise: ({ before, after }) => compare([before], [after]),
		verify: ({ workload }, { after, broken }) => {
			expect(workload.incompleteRuns).toMatchObject([
				{ runId: after.manifest.runId },
			]);
			expect(workload.notCompared).toMatchObject([
				{
					title: broken,
					reason: "failed in at least one run",
					before: ["passed"],
					after: ["failed"],
				},
			]);
		},
	}),
);

test(
	"a recording without runner results still compares its passed mint attempts",
	cliMint({
		setup: async ({ compareDirectories }, { scope }) => {
			const timed = { title: "draws a trend", setupMs: 100, verifyMs: 70 };
			const runs = await recordRuns(scope, {
				before: [timed],
				after: [timed],
			});
			await dropRunnerResults(runs.after);
			return { compareDirectories, runs };
		},
		exercise: ({ compareDirectories, runs }) => compareDirectories(runs),
		verify: ({ ranking, workload }) => {
			expect(ranking).toHaveLength(1);
			expect(workload.notCompared).toEqual([]);
		},
	}),
);

test(
	"a passed attempt before a failed attempt is failed, not retried",
	mint({
		setup: () => {
			const broken = "adds a late fee";
			const before = savedRun("before", broken);
			const after = savedRun("after", {
				title: broken,
				attempts: ["passed", "failed"],
				results: [],
			});
			return { before, after, broken };
		},
		exercise: ({ before, after }) => compare([before], [after]),
		verify: ({ workload }, { broken }) => {
			expect(workload.notCompared).toMatchObject([
				{
					title: broken,
					reason: "failed in at least one run",
					before: ["passed"],
					after: ["failed"],
				},
			]);
		},
	}),
);

test(
	"a test skipped before and failed after is listed as failed",
	mint({
		setup: () => {
			const broken = "exports the history";
			const before = savedRun("before", {
				title: broken,
				attempts: [],
				results: ["skipped"],
			});
			const after = savedRun("after", {
				title: broken,
				attempts: ["failed", "failed"],
				results: ["failed"],
			});
			return { before, after, broken };
		},
		exercise: ({ before, after }) => compare([before], [after]),
		verify: ({ workload }, { broken }) => {
			expect(workload.notCompared).toMatchObject([
				{
					title: broken,
					reason: "failed in at least one run",
					before: ["skipped"],
					after: ["failed"],
				},
			]);
		},
	}),
);

test(
	"a passed attempt followed by an interrupted retry is reported as retried",
	mint({
		setup: () => {
			const flaky = "adds a late fee";
			const before = savedRun("before", flaky);
			const after = savedRun("after", {
				title: flaky,
				attempts: ["passed", "incomplete"],
				results: [],
			});
			return { before, after, flaky };
		},
		exercise: ({ before, after }) => compare([before], [after]),
		verify: ({ workload }, { after, flaky }) => {
			expect(workload.incompleteRuns).toMatchObject([
				{ runId: after.manifest.runId },
			]);
			expect(workload.notCompared).toMatchObject([
				{
					title: flaky,
					reason: "retried in at least one run",
					before: ["passed"],
					after: ["retried"],
				},
			]);
		},
	}),
);

test(
	"a test that recovered then was interrupted on another retry is reported as retried",
	mint({
		setup: () => {
			const flaky = "adds a late fee";
			const before = savedRun("before", flaky);
			const after = savedRun("after", {
				title: flaky,
				attempts: ["failed", "passed", "incomplete"],
				results: [],
			});
			return { before, after, flaky };
		},
		exercise: ({ before, after }) => compare([before], [after]),
		verify: ({ workload }, { after, flaky }) => {
			expect(workload.incompleteRuns).toMatchObject([
				{ runId: after.manifest.runId },
			]);
			expect(workload.notCompared).toMatchObject([
				{
					title: flaky,
					reason: "retried in at least one run",
					before: ["passed"],
					after: ["retried"],
				},
			]);
		},
	}),
);

test(
	"a passed then failed attempt remains failed when a later attempt is interrupted",
	mint({
		setup: () => {
			const broken = "adds a late fee";
			const before = savedRun("before", broken);
			const after = savedRun("after", {
				title: broken,
				attempts: ["passed", "failed", "incomplete"],
				results: [],
			});
			return { before, after, broken };
		},
		exercise: ({ before, after }) => compare([before], [after]),
		verify: ({ workload }, { after, broken }) => {
			expect(workload.incompleteRuns).toMatchObject([
				{ runId: after.manifest.runId },
			]);
			expect(workload.notCompared).toMatchObject([
				{
					title: broken,
					reason: "failed in at least one run",
					before: ["passed"],
					after: ["failed"],
				},
			]);
		},
	}),
);

test(
	"a skipped runner result marks a passed attempt skipped",
	mint({
		setup: () => {
			const skipped = "exports a file";
			const before = savedRun("before", skipped);
			const after = savedRun("after", {
				title: skipped,
				attempts: ["passed"],
				results: ["passed", "skipped"],
			});
			return { before, after, skipped };
		},
		exercise: ({ before, after }) => compare([before], [after]),
		verify: ({ workload, ranking }, { skipped }) => {
			expect(ranking).toEqual([]);
			expect(workload.notCompared).toMatchObject([
				{
					title: skipped,
					reason: "skipped in at least one run",
					before: ["passed"],
					after: ["skipped"],
				},
			]);
		},
	}),
);

test(
	"a skipped runner result marks a test skipped even with an incomplete later attempt",
	mint({
		setup: () => {
			const skipped = "exports a file";
			const before = savedRun("before", skipped);
			const after = savedRun("after", {
				title: skipped,
				attempts: ["passed", "incomplete"],
				results: ["skipped"],
			});
			return { before, after, skipped };
		},
		exercise: ({ before, after }) => compare([before], [after]),
		verify: ({ workload, ranking }, { after, skipped }) => {
			expect(ranking).toEqual([]);
			expect(workload.incompleteRuns).toMatchObject([
				{ runId: after.manifest.runId },
			]);
			expect(workload.notCompared).toMatchObject([
				{
					title: skipped,
					reason: "skipped in at least one run",
					before: ["passed"],
					after: ["skipped"],
				},
			]);
		},
	}),
);

test(
	"a skipped runner result does not hide a failed last completed attempt",
	mint({
		setup: () => {
			const broken = "adds a late fee";
			const before = savedRun("before", broken);
			const after = savedRun("after", {
				title: broken,
				attempts: ["failed", "failed"],
				results: ["skipped"],
			});
			return { before, after, broken };
		},
		exercise: ({ before, after }) => compare([before], [after]),
		verify: ({ workload, ranking }, { broken }) => {
			expect(ranking).toEqual([]);
			expect(workload.notCompared).toMatchObject([
				{
					title: broken,
					reason: "failed in at least one run",
					before: ["passed"],
					after: ["failed"],
				},
			]);
		},
	}),
);

test(
	"a failed runner result reports the test as failed even when a later result passed",
	mint({
		setup: () => {
			const broken = "adds a late fee";
			const before = savedRun("before", broken);
			const after = savedRun("after", {
				title: broken,
				attempts: ["passed"],
				results: ["failed", "passed"],
			});
			return { before, after, broken };
		},
		exercise: ({ before, after }) => compare([before], [after]),
		verify: ({ workload, ranking }, { broken }) => {
			expect(ranking).toEqual([]);
			expect(workload.notCompared).toMatchObject([
				{
					title: broken,
					reason: "failed in at least one run",
					before: ["passed"],
					after: ["failed"],
				},
			]);
		},
	}),
);

test(
	"a failed runner result is reported ahead of a skipped result",
	mint({
		setup: () => {
			const broken = "adds a late fee";
			const before = savedRun("before", broken);
			const after = savedRun("after", {
				title: broken,
				attempts: ["passed"],
				results: ["skipped", "failed"],
			});
			return { before, after, broken };
		},
		exercise: ({ before, after }) => compare([before], [after]),
		verify: ({ workload }, { broken }) => {
			expect(workload.notCompared).toMatchObject([
				{
					title: broken,
					reason: "failed in at least one run",
					before: ["passed"],
					after: ["failed"],
				},
			]);
		},
	}),
);

test(
	"a test skipped in one run and failed in another is listed as failed",
	mint({
		setup: () => {
			const broken = "exports the history";
			const before = [savedRun("before", broken)];
			const after = [
				savedRun("skipped", {
					title: broken,
					attempts: [],
					results: ["skipped"],
				}),
				savedRun("again", {
					title: broken,
					attempts: ["failed", "failed"],
					results: ["failed"],
				}),
			];
			return { before, after, broken };
		},
		exercise: ({ before, after }) => compare(before, after),
		verify: ({ workload }, { broken }) => {
			expect(workload.notCompared).toMatchObject([
				{
					title: broken,
					reason: "failed in at least one run",
					before: ["passed"],
					after: ["skipped", "failed"],
				},
			]);
		},
	}),
);

test(
	"a test skipped in one run and retried in another is listed as skipped",
	mint({
		setup: () => {
			const title = "exports a file";
			const before = [savedRun("before", title)];
			const after = [
				savedRun("skipped", {
					title,
					attempts: [],
					results: ["skipped"],
				}),
				savedRun("again", {
					title,
					attempts: ["failed", "passed"],
					results: ["passed"],
				}),
			];
			return { before, after, title };
		},
		exercise: ({ before, after }) => compare(before, after),
		verify: ({ workload }, { title }) => {
			expect(workload.notCompared).toMatchObject([
				{
					title,
					reason: "skipped in at least one run",
					before: ["passed"],
					after: ["skipped", "retried"],
				},
			]);
		},
	}),
);

test(
	"elapsed time is left unknown, because summed work can rise while overlapping tests finish sooner",
	cliMint({
		setup: async ({ compareDirectories }, { scope }) => {
			const testMs = 100;
			const slowerMs = 50;
			const exerciseMs = 10;
			const verifyMs = 10;
			const between = (startsAtMs: number, endsAtMs: number) => ({
				startsAtMs,
				setupMs: endsAtMs - startsAtMs - exerciseMs - verifyMs,
				exerciseMs,
				verifyMs,
			});
			const trend = "draws a trend";
			const status = "refreshes the build status";
			// Finishes after 200 ms.
			const oneAfterAnother = [
				{ title: trend, ...between(0, testMs) },
				{ title: status, ...between(testMs, 2 * testMs) },
			];
			// Finishes after 150 ms, though each test got slower.
			const sideBySide = [
				{ title: trend, ...between(0, testMs + slowerMs) },
				{ title: status, ...between(0, testMs + slowerMs) },
			];
			const runs = await recordRuns(scope, {
				before: oneAfterAnother,
				after: sideBySide,
			});
			return { compareDirectories, runs, slowerMs };
		},
		exercise: ({ compareDirectories, runs }) => compareDirectories(runs),
		verify: ({ ranking, summedWork, elapsed }, { slowerMs }) => {
			expect(ranking).toMatchObject([
				{ total: { deltaMs: slowerMs } },
				{ total: { deltaMs: slowerMs } },
			]);
			expect(summedWork.deltaMs).toBe(2 * slowerMs);
			expect(elapsed).toBe("unknown");
		},
	}),
);

test(
	"two tests that share a title in one run are listed instead of compared, because nothing shows which is which",
	cliMint({
		setup: async ({ compareDirectories }, { scope }) => {
			const title = "renders a panel";
			const quick = { title, setupMs: 10, verifyMs: 5 };
			const slow = { title, setupMs: 500, verifyMs: 5 };
			// Only the order changes. Neither test got faster.
			const runs = await recordRuns(scope, {
				before: [slow, quick],
				after: [quick, slow],
			});
			return { compareDirectories, runs, title };
		},
		exercise: ({ compareDirectories, runs }) => compareDirectories(runs),
		verify: ({ workload, ranking }, { title }) => {
			expect(ranking).toEqual([]);
			expect(workload.notCompared).toMatchObject([
				{ title: titled(title), reason: "several tests share this title" },
			]);
		},
	}),
);

test(
	"a test absent from a completed run is reported as missing even when another run was interrupted",
	mint({
		setup: () => {
			const first = "draws a trend";
			const missing = "exports a file";
			const before = [savedRun("before", first, missing)];
			const after = [
				savedRun("complete", first),
				savedRun("interrupted", {
					title: first,
					attempts: ["incomplete"],
					results: [],
				}),
			];
			return { before, after, missing };
		},
		exercise: ({ before, after }) => compare(before, after),
		verify: ({ workload }, { missing }) => {
			expect(workload.notCompared).toEqual(
				expect.arrayContaining([
					expect.objectContaining({
						title: missing,
						reason: "missing from at least one run",
						before: ["passed"],
						after: ["absent", "unknown"],
					}),
				]),
			);
		},
	}),
);

test(
	"a test absent from a completed run is reported as missing even when it started in an interrupted run",
	mint({
		setup: () => {
			const first = "draws a trend";
			const missing = "exports a file";
			const before = [savedRun("before", first, missing)];
			const after = [
				savedRun("complete", first),
				savedRun("interrupted", {
					title: missing,
					attempts: ["incomplete"],
					results: [],
				}),
			];
			return { before, after, missing };
		},
		exercise: ({ before, after }) => compare(before, after),
		verify: ({ workload }, { missing }) => {
			expect(workload.notCompared).toEqual(
				expect.arrayContaining([
					expect.objectContaining({
						title: missing,
						reason: "missing from at least one run",
						before: ["passed"],
						after: ["absent", "incomplete"],
					}),
				]),
			);
		},
	}),
);

test(
	"a duplicate title reason takes priority over a failure for the same title",
	mint({
		setup: () => {
			const title = "renders a panel";
			const quick = { title, setupMs: 10, verifyMs: 5 };
			const slow = { title, setupMs: 500, verifyMs: 5 };
			const before = savedRun("before", slow, quick);
			const after = savedRun("after", {
				title,
				attempts: ["failed", "failed"],
				results: ["failed"],
			});
			return { before, after, title };
		},
		exercise: ({ before, after }) => compare([before], [after]),
		verify: ({ workload, ranking }, { title }) => {
			expect(ranking).toEqual([]);
			expect(workload.notCompared).toMatchObject([
				{
					title,
					reason: "several tests share this title",
					before: ["several tests"],
					after: ["failed"],
				},
			]);
		},
	}),
);

test(
	"after an interruption, the unfinished test is incomplete and one that never started is unknown, not removed",
	cliMint({
		setup: async ({ compareDirectories }, { scope }) => {
			const interrupted = "draws a trend";
			const neverStarted = "refreshes the build status";
			const runs = await recordRuns(scope, {
				before: [interrupted, neverStarted],
				after: [interrupted, neverStarted],
			});
			// The run stops mid-verification, leaving an incomplete attempt and a diagnostic.
			await interruptDuringFirstTest(runs.after);
			return { compareDirectories, runs, interrupted, neverStarted };
		},
		exercise: ({ compareDirectories, runs }) => compareDirectories(runs),
		verify: ({ workload }, { runs, interrupted, neverStarted }) => {
			expect(workload.incompleteRuns).toMatchObject([
				{
					runId: basename(runs.after),
					diagnostics: [expect.stringContaining("Incomplete attempt")],
				},
			]);
			expect(workload.removed).toEqual([]);
			const outcomeAfter = (title: string, outcome: string, reason: string) =>
				expect.objectContaining({
					title: titled(title),
					reason,
					after: [outcome],
				});
			expect(workload.notCompared).toEqual(
				expect.arrayContaining([
					outcomeAfter(
						interrupted,
						"incomplete",
						"interrupted in at least one run",
					),
					outcomeAfter(
						neverStarted,
						"unknown",
						"unknown in an interrupted run",
					),
				]),
			);
		},
	}),
);

test(
	"an interruption in a before run is listed in incomplete runs",
	cliMint({
		setup: async ({ compareDirectories }, { scope }) => {
			const interrupted = "draws a trend";
			const runs = await recordRuns(scope, {
				before: [interrupted],
				after: [interrupted],
			});
			await interruptDuringFirstTest(runs.before);
			return { compareDirectories, runs, interrupted };
		},
		exercise: ({ compareDirectories, runs }) => compareDirectories(runs),
		verify: ({ workload }, { runs, interrupted }) => {
			expect(workload.incompleteRuns).toMatchObject([
				{
					runId: basename(runs.before),
					diagnostics: [expect.stringContaining("Incomplete attempt")],
				},
			]);
			expect(workload.notCompared).toMatchObject([
				{
					title: titled(interrupted),
					reason: "interrupted in at least one run",
					before: ["incomplete"],
					after: ["passed"],
				},
			]);
		},
	}),
);

test(
	"a phase lost from a damaged recording is not counted as taking no time",
	cliMint({
		setup: async ({ compareDirectories }, { scope }) => {
			const untimed = "draws a trend";
			const runs = await recordRuns(scope, {
				before: [untimed],
				after: [untimed],
			});
			await damageFirstVerification(runs.after);
			return { compareDirectories, runs, untimed };
		},
		exercise: ({ compareDirectories, runs }) => compareDirectories(runs),
		verify: ({ workload, ranking }, { runs, untimed }) => {
			expect(ranking).toEqual([]);
			expect(workload.notCompared).toMatchObject([
				{
					title: titled(untimed),
					reason: "lacks phase timings in at least one run",
					before: ["passed"],
					after: ["passed without timings"],
				},
			]);
			expect(workload.incompleteRuns).toMatchObject([
				{ runId: basename(runs.after) },
			]);
		},
	}),
);

for (const { name, change } of [
	...(["verify", "teardown"] as const).map((missing) => ({
		name: `a repeated phase name does not stand in for a missing ${missing} phase`,
		change: (phases: ComparisonRun["attempts"][number]["phases"]) =>
			phases.map((p) =>
				p.phase === missing ? { ...p, phase: "setup" as const } : p,
			),
	})),
	...(["setup", "exercise", "verify", "teardown"] as const).map((failed) => ({
		name: `a failed ${failed} phase makes a passed attempt untimed instead of joining its totals`,
		change: (phases: ComparisonRun["attempts"][number]["phases"]) =>
			phases.map((p) =>
				p.phase === failed ? { ...p, status: "failed" as const } : p,
			),
	})),
	{
		name: "an extra phase does not satisfy the requirement for exactly four phases",
		change: (phases: ComparisonRun["attempts"][number]["phases"]) => [
			...phases,
			...phases.filter((p) => p.phase === "setup"),
		],
	},
]) {
	test(
		name,
		mint({
			setup: () => {
				const untimed = "draws a trend";
				const before = savedRun("before", untimed);
				const after = savedRun("after", untimed);
				const [attempt] = after.attempts;
				if (!attempt) throw new Error("Expected an attempt");
				attempt.phases = change(attempt.phases);
				return { before, after, untimed };
			},
			exercise: ({ before, after }) => compare([before], [after]),
			verify: ({ workload, ranking }, { untimed }) => {
				expect(ranking).toEqual([]);
				expect(workload.notCompared).toMatchObject([
					{
						title: untimed,
						reason: "lacks phase timings in at least one run",
						before: ["passed"],
						after: ["passed without timings"],
					},
				]);
			},
		}),
	);
}

test(
	"a failed runner result lists the test failed even when its timed attempt passed",
	cliMint({
		setup: async ({ compareDirectories }, { scope }) => {
			const hooked = "verifies an invoice before closing it";
			// The fixture's afterEach fails after the timed minted attempt has passed.
			const run = await recordVitestRun(
				scope,
				"failed",
				"test/fixtures/reporting.hook.case.ts",
			);
			const runs = { before: run, after: run };
			return { compareDirectories, runs, hooked };
		},
		exercise: ({ compareDirectories, runs }) => compareDirectories(runs),
		verify: ({ workload, ranking }, { hooked }) => {
			expect(ranking).toEqual([]);
			expect(workload.notCompared).toMatchObject([
				{
					title: titled(hooked),
					reason: "failed in at least one run",
					before: ["failed"],
					after: ["failed"],
				},
			]);
		},
	}),
);

test(
	"a test missing from some repeated runs while present on both sides is listed instead of compared",
	mint({
		setup: () => {
			const always = { title: "draws a trend", setupMs: 100, verifyMs: 70 };
			const returning = { title: "shows a count", setupMs: 400, verifyMs: 5 };
			const leaving = { title: "exports a file", setupMs: 300, verifyMs: 5 };
			const before = [
				savedRun("before-1", always, leaving),
				savedRun("before-2", always, returning, leaving),
			];
			const after = [
				savedRun("after-1", always, returning),
				savedRun("after-2", always, returning, leaving),
			];
			return { before, after, returning, leaving };
		},
		exercise: ({ before, after }) => compare(before, after),
		verify: ({ workload }, { returning, leaving }) => {
			expect(workload.added).toEqual([]);
			expect(workload.removed).toEqual([]);
			expect(workload.notCompared).toMatchObject([
				{
					title: leaving.title,
					reason: "missing from at least one run",
					before: ["passed", "passed"],
					after: ["absent", "passed"],
				},
				{
					title: returning.title,
					reason: "missing from at least one run",
					before: ["absent", "passed"],
					after: ["passed", "passed"],
				},
			]);
		},
	}),
);

test(
	"a title absent from one entire side is added or removed only if every run on the other side passed",
	mint({
		setup: () => {
			const always = "draws a trend";
			const gone = "prints the board";
			const fresh = "loads the history";
			const leaving = "exports a file";
			const entering = "shows a count";
			const before = [
				savedRun("before-1", always, gone),
				savedRun("before-2", always, leaving, gone),
			];
			const after = [
				savedRun("after-1", always, entering, fresh),
				savedRun("after-2", always, fresh),
			];
			return { before, after, gone, fresh, leaving, entering };
		},
		exercise: ({ before, after }) => compare(before, after),
		verify: ({ workload }, { gone, fresh, leaving, entering }) => {
			expect(workload.added).toEqual([fresh]);
			expect(workload.removed).toEqual([gone]);
			expect(workload.notCompared).toMatchObject([
				{
					title: leaving,
					reason: "missing from at least one run",
					before: ["absent", "passed"],
					after: ["absent", "absent"],
				},
				{
					title: entering,
					reason: "missing from at least one run",
					before: ["absent", "absent"],
					after: ["passed", "absent"],
				},
			]);
		},
	}),
);

test(
	"a test missing from only some of the repeated runs is listed and left out of the summed work",
	mint({
		setup: () => {
			const always = { title: "draws a trend", setupMs: 100, verifyMs: 70 };
			const sometimes = { title: "exports a file", setupMs: 500, verifyMs: 5 };
			// It ran in half of the before runs and a quarter of the after runs.
			// Counting its time would look like a saving.
			const before = [
				savedRun("before-1", always, sometimes),
				savedRun("before-2", always),
			];
			const after = [
				// The two middle setup times still average 100 ms despite a slow outlier.
				savedRun("after-1", { ...always, setupMs: 50 }),
				savedRun("after-2", { ...always, setupMs: 150 }),
				savedRun("after-3", { ...always, setupMs: 1000 }, sometimes),
				savedRun("after-4", { ...always, setupMs: 10 }),
			];
			return { before, after, always, sometimes };
		},
		exercise: ({ before, after }) => compare(before, after),
		verify: ({ workload, ranking, summedWork }, { always, sometimes }) => {
			expect(ranking).toMatchObject([
				{ title: always.title, setup: { after: { medianMs: 100 } } },
			]);
			expect(summedWork.deltaMs).toBe(0);
			expect(workload.added).toEqual([]);
			expect(workload.removed).toEqual([]);
			expect(workload.notCompared).toMatchObject([
				{
					title: sometimes.title,
					reason: "missing from at least one run",
					before: ["passed", "absent"],
					after: ["absent", "absent", "passed", "absent"],
				},
			]);
		},
	}),
);

for (const side of ["before", "after"]) {
	test(
		`the comparison rejects a request with no ${side} runs`,
		mint({
			setup: () => ({
				before: side === "before" ? [] : [savedRun("before", "draws a trend")],
				after: side === "after" ? [] : [savedRun("after", "draws a trend")],
			}),
			exercise: ({ before, after }) =>
				captureOutcome(() => compare(before, after)),
			verify: (outcome) =>
				expect(failureOf(outcome)).toEqual(
					new Error("Supply at least one run on each side"),
				),
		}),
	);
}
