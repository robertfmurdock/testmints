import { writeFile } from "node:fs/promises";
import { resolve } from "node:path";
import { assert, expect, test } from "vitest";
import type { ResourceScope, TestmintEvent } from "../src/index.js";
import { type RunAttempt, readRun } from "../src/node.js";
import { readManifest } from "../src/reporting.js";
import { mint } from "../src/vitest.js";
import { captureOutcome } from "./capture-outcome.js";
import {
	playwrightRetry,
	producerEvents,
	recordVitestRun,
	runnerResults,
} from "./saved-runs.js";

test(
	"a saved member report shows how long verification took",
	mint({
		setup: ({ scope }) => recordMemberReport(scope),
		exercise: ({ directory }) => readRun(directory),
		verify: ({ attempts }, { verification }) => {
			const report = onlyAttempt(attempts);
			expect(report.title).toBe(verification.title);
			expect(report.status).toBe("passed");
			const verify = report.phases.find((phase) => phase.phase === "verify");
			expect(verify).toMatchObject({
				status: "passed",
				durationMs: verification.durationMs,
			});
		},
	}),
);

test(
	"a failed download skips verification and the retry verifies the same receipt",
	mint({
		setup: ({ scope }) =>
			recordVitestRun(
				scope,
				"passed",
				"test/fixtures/ranking.case.ts",
				"-t",
				"downloads a receipt",
			),
		exercise: readRun,
		verify: ({ attempts }) => {
			const { first, retry } = failedThenPassed(attempts);
			expect(verificationOf(first)).toMatchObject({
				status: "skipped",
				reason: "exercise failed",
			});
			expect(verificationOf(retry)).toMatchObject({ status: "passed" });
		},
	}),
);

test(
	"Vitest reports a cleanup failure on the test when it cannot identify an attempt",
	mint({
		setup: ({ scope }) =>
			recordVitestRun(scope, "failed", "test/fixtures/reporting.hook.case.ts"),
		exercise: readRun,
		verify: ({ attempts, testResults, failed }) => {
			const invoice = onlyAttempt(attempts);
			expect(verificationOf(invoice)).toMatchObject({ status: "passed" });
			expect(invoice.status).toBe("passed");
			expect(invoice.results).toEqual([]);

			expect(testResults).toMatchObject([
				{
					testId: invoice.testId,
					status: "failed",
					error: {
						message: expect.stringContaining("could not close the invoice"),
					},
				},
			]);
			expect(failed).toBe(true);
		},
	}),
);

test(
	"Playwright identifies which attempt failed cleanup even after a successful retry",
	mint({
		setup: ({ scope }) => playwrightRetry(scope, "invoice cleanup"),
		exercise: readRun,
		verify: ({ attempts, manifest, failed, incomplete }) => {
			const { first, retry } = failedThenPassed(attempts);
			expect(verificationOf(first)).toMatchObject({ status: "passed" });
			expect(first.attemptId).toBe(`${first.testId}-0`);
			expect(first.results).toMatchObject([
				{
					attemptId: first.attemptId,
					status: "failed",
					error: { message: expect.stringContaining("invoice cleanup failed") },
				},
			]);
			expect(retry.attemptId).toBe(`${first.testId}-1`);
			expect(retry.results).toMatchObject([
				{ attemptId: retry.attemptId, status: "passed" },
			]);
			expect(manifest.verdict).toBe("passed");
			expect(failed).toBe(false);
			expect(incomplete).toBe(false);
		},
	}),
	15_000,
);

test(
	"a timeout without a phase recording stays separate from its retry and a second test with the same title",
	mint({
		setup: ({ scope }) => playwrightRetry(scope, "downloads the invoice", 2),
		exercise: readRun,
		verify: ({ attempts, manifest, incomplete }) => {
			const timeout = onlyAttempt(
				attempts.filter((attempt) => attempt.status === "failed"),
			);
			const sameTest = attempts.filter(
				(attempt) => attempt.testId === timeout.testId,
			);
			const other = onlyAttempt(
				attempts.filter((attempt) => attempt.testId !== timeout.testId),
			);
			const { retry } = failedThenPassed(sameTest);

			expect(timeout.phases).toEqual([]);
			expect(timeout.producerId).toBeUndefined();
			expect(timeout.attemptId).toBe(`${timeout.testId}-0`);
			expect(timeout.results).toMatchObject([
				{
					attemptId: timeout.attemptId,
					status: "failed",
					error: {
						message: expect.stringContaining("Test timeout of 500ms exceeded"),
					},
				},
			]);
			expect(retry.attemptId).toBe(`${timeout.testId}-1`);
			expect(retry.title).toBe(timeout.title);
			expect(other).toMatchObject({
				title: timeout.title,
				attemptId: `${other.testId}-0`,
				status: "passed",
			});
			expect(manifest.verdict).toBe("passed");
			expect(incomplete).toBe(true);
		},
	}),
	15_000,
);

test(
	"a later pass leaves the earlier runner failure visible for the same test",
	mint({
		setup: async ({ scope }) => {
			const { directory } = await recordMemberReport(scope);
			const [pass] = await runnerResults(directory);
			assert.isDefined(pass);
			const failure = { ...pass, status: "failed" as const };
			await writeFile(
				resolve(directory, "events", "runner.ndjson"),
				[failure, pass].map((result) => JSON.stringify(result)).join("\n"),
			);
			return { directory, testId: pass.testId };
		},
		exercise: ({ directory }) => readRun(directory),
		verify: ({ testResults }, { testId }) => {
			expect(testResults).toMatchObject([
				{ testId, status: "failed" },
				{ testId, status: "passed" },
			]);
		},
	}),
);

test(
	"an interrupted retry leaves the completed attempt and the unfinished retry in order",
	mint({
		setup: async ({ scope }) => {
			const { directory, path, events } = await recordMemberReport(scope);
			const start = events[0];
			const end = events.at(-1);
			if (start?.kind !== "attempt.start" || end?.kind !== "attempt.end")
				throw new Error("Expected a completed attempt");
			const retry = { ...start, attemptId: "retry", seq: end.seq + 1 };
			await writeEvents(path, [...events, retry]);
			return { directory, start, retry };
		},
		exercise: ({ directory }) => readRun(directory),
		verify: ({ attempts, incomplete }, { start, retry }) => {
			expect(attempts).toMatchObject([
				{ testId: start.testId, attemptId: start.attemptId, status: "passed" },
				{
					testId: start.testId,
					attemptId: retry.attemptId,
					status: "incomplete",
				},
			]);
			expect(incomplete).toBe(true);
		},
	}),
);

test(
	"two verification endings keep both durations so a comparison can reject the duplicate",
	mint({
		setup: async ({ scope }) => {
			const { directory, path, events, verification } =
				await recordMemberReport(scope);
			const second = {
				...verification,
				durationMs: verification.durationMs + 10,
			};
			events.splice(events.indexOf(verification) + 1, 0, second);
			await writeEvents(
				path,
				events.map((event, seq) => ({ ...event, seq })),
			);
			return { directory, verification, second };
		},
		exercise: ({ directory }) => readRun(directory),
		verify: ({ attempts }, { verification, second }) => {
			const report = onlyAttempt(attempts);
			expect(
				report.phases
					.filter((p) => p.phase === "verify")
					.map((p) => p.durationMs),
			).toEqual([verification.durationMs, second.durationMs]);
		},
	}),
);

test(
	"phases follow producer sequence even when the file lists them in reverse",
	mint({
		setup: async ({ scope }) => {
			const { directory, events, path, verification } =
				await recordMemberReport(scope);
			const phases = events.slice(1, -1).reverse();
			events.splice(1, phases.length, ...phases);
			await writeEvents(path, events);
			return { directory, verification };
		},
		exercise: ({ directory }) => readRun(directory),
		verify: ({ manifest, attempts, diagnostics }, { verification }) => {
			const report = onlyAttempt(attempts);
			expect(diagnostics).toEqual([]);
			expect(manifest.runId).toBe(verification.runId);
			expect(report.testId).toBe(verification.testId);
			expect(report.attemptId).toBe(verification.attemptId);
			expect(report.producerId).toBe(verification.producerId);
			expect(report.status).toBe("passed");
			expect(report.phases.map((phase) => phase.phase)).toEqual([
				"setup",
				"exercise",
				"verify",
				"teardown",
			]);
		},
	}),
);

test(
	"a truncated verification has a start but no duration even when Vitest reports a pass",
	mint({
		setup: async ({ scope }) => {
			const { directory, path, events, verification } =
				await recordMemberReport(scope);
			const beforeVerificationEnded = events.slice(
				0,
				events.indexOf(verification),
			);
			await writeEvents(path, beforeVerificationEnded, '{"v":');
			return directory;
		},
		exercise: readRun,
		verify: ({ attempts, testResults, incomplete, diagnostics }) => {
			const report = onlyAttempt(attempts);
			expect(testResults).toMatchObject([{ status: "passed" }]);
			expect(report.status).toBe("incomplete");
			expect(report.events.at(-1)).toMatchObject({
				kind: "phase.start",
				phase: "verify",
			});
			expect(report.phases.map((phase) => phase.phase)).toEqual([
				"setup",
				"exercise",
			]);
			expect(incomplete).toBe(true);
			expect(diagnostics).toContainEqual(
				expect.stringContaining("Incomplete attempt"),
			);
		},
	}),
);

test(
	"an unsupported manifest rejects the whole read even when the event files are valid",
	mint({
		setup: async ({ scope }) => {
			const directory = await recordVitestRun(
				scope,
				"passed",
				"test/fixtures/reporting.case.ts",
			);
			const manifest = await readManifest(directory);
			const version = 2;
			await writeFile(
				resolve(directory, "manifest.json"),
				JSON.stringify({ ...manifest, v: version }),
			);
			return { directory, version };
		},
		exercise: ({ directory }) => captureOutcome(() => readRun(directory)),
		verify: (outcome, { version }) => {
			expect(outcome).toEqual({
				ok: false,
				error: new Error(`Unsupported manifest version ${version}`),
			});
		},
	}),
);

function verificationOf(attempt: RunAttempt) {
	return attempt.phases.find((phase) => phase.phase === "verify");
}

function onlyAttempt(attempts: RunAttempt[]) {
	expect(attempts).toHaveLength(1);
	const [attempt] = attempts;
	assert.isDefined(attempt);
	return attempt;
}

function failedThenPassed(attempts: RunAttempt[]) {
	expect(attempts).toHaveLength(2);
	const first = onlyAttempt(
		attempts.filter((attempt) => attempt.status === "failed"),
	);
	const retry = onlyAttempt(
		attempts.filter((attempt) => attempt.status === "passed"),
	);
	expect(retry.testId).toBe(first.testId);
	expect(retry.attemptId).not.toBe(first.attemptId);
	return { first, retry };
}

async function recordMemberReport(scope: ResourceScope) {
	const directory = await recordVitestRun(
		scope,
		"passed",
		"test/fixtures/reporting.case.ts",
	);
	const [file] = (await readManifest(directory)).producerFiles;
	if (!file) throw new Error("Missing Vitest producer");
	const path = resolve(directory, "events", file);
	const events = await producerEvents(path);
	const verification = events.find(
		(event) => event.kind === "phase.end" && event.phase === "verify",
	);
	if (verification?.kind !== "phase.end")
		throw new Error("Expected a verified member report");
	return { directory, events, path, verification };
}

function writeEvents(path: string, events: TestmintEvent[], tail = "") {
	const lines = events.map((event) => JSON.stringify(event));
	return writeFile(path, [...lines, tail].join("\n"));
}
