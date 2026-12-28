import { appendFile } from "node:fs/promises";
import { resolve } from "node:path";
import { afterAll, expect, test } from "vitest";
import { createMint } from "../src/vitest.js";
import { captureOutcome } from "./capture-outcome.js";
import { compileExample, setTimings } from "./example-scripts.js";
import { playwrightRetry, recordVitestRun } from "./saved-runs.js";

const mint = createMint(
	{ shared: ({ scope }) => compileExample(scope, "rank") },
	afterAll,
);

test(
	"Vitest ranks by verification time and excludes the fastest result when its cleanup failed",
	mint({
		setup: async (rank, { scope }) => {
			const directory = await recordVitestRun(
				scope,
				"failed",
				"test/fixtures/ranking.case.ts",
				"test/fixtures/reporting.hook.case.ts",
			);
			const receipt = {
				title: "downloads a receipt",
				setupMs: 1,
				verifyMs: 20,
			};
			const invoice = {
				title: "exports an invoice",
				setupMs: 100,
				verifyMs: 1.25,
			};
			const failedCleanup = {
				title: "verifies an invoice before closing it",
				setupMs: 1,
				verifyMs: 0.5,
			};
			await setTimings(directory, [receipt, invoice, failedCleanup]);
			return { rank, directory, receipt, invoice };
		},
		exercise: ({ rank, directory }) => rank(directory),
		verify: (ranking, { invoice, receipt }) => {
			expect(ranking).toMatchObject([
				{
					title: expect.stringContaining(invoice.title),
					durationMs: invoice.verifyMs,
				},
				{
					title: expect.stringContaining(receipt.title),
					durationMs: receipt.verifyMs,
				},
			]);
		},
	}),
	15_000,
);

test(
	"Playwright ranks the longer export first by verification time and excludes the failed attempt",
	mint({
		setup: async (rank, { scope }) => {
			const directory = await playwrightRetry(
				scope,
				"invoice cleanup|exports an invoice",
			);
			const retried = {
				title: "verifies the invoice",
				setupMs: 1,
				verifyMs: 20,
			};
			const invoice = {
				title: "exports an invoice",
				setupMs: 100,
				verifyMs: 1.25,
			};
			await setTimings(directory, [retried, invoice]);
			return { rank, directory, retried, invoice };
		},
		exercise: ({ rank, directory }) => rank(directory),
		verify: (ranking, { invoice, retried }) => {
			expect(ranking).toMatchObject([
				{
					title: expect.stringContaining(invoice.title),
					durationMs: invoice.verifyMs,
					attemptId: expect.stringMatching(/-0$/),
				},
				{
					title: expect.stringContaining(retried.title),
					durationMs: retried.verifyMs,
					attemptId: expect.stringMatching(/-1$/),
				},
			]);
		},
	}),
	15_000,
);

test(
	"a truncated runner stream stops the script before it prints a partial ranking",
	mint({
		setup: async (rank, { scope }) => {
			const directory = await recordVitestRun(
				scope,
				"passed",
				"test/fixtures/reporting.case.ts",
			);
			await appendFile(resolve(directory, "events", "runner.ndjson"), '{"v":');
			return { rank, directory };
		},
		exercise: ({ rank, directory }) => captureOutcome(() => rank(directory)),
		verify: (outcome) =>
			expect(outcome).toMatchObject({
				ok: false,
				error: {
					code: 1,
					stdout: "",
					stderr: expect.stringContaining("runner.ndjson:2"),
				},
			}),
	}),
	15_000,
);
