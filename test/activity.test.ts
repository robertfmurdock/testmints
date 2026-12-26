import { execFile } from "node:child_process";
import { resolve } from "node:path";
import { promisify } from "node:util";
import { expect, test } from "vitest";
import { report } from "../examples/activity/query.js";
import { readRun } from "../src/node.js";
import { mint } from "../src/vitest.js";
import { captureOutcome, failureOf } from "./capture-outcome.js";
import { onlyRun } from "./saved-runs.js";
import { temporaryDirectory } from "./temporary-directory.js";

function playwright(root: string, config: string, activity = "on") {
	return promisify(execFile)(
		process.execPath,
		[
			"node_modules/@playwright/test/cli.js",
			"test",
			"-c",
			config,
			"--output",
			resolve(root, "results"),
		],
		{ env: { ...process.env, ACTIVITY_ROOT: root, ACTIVITY: activity } },
	);
}
async function rowsWithRecordedDurations(root: string) {
	const directory = await onlyRun(root);
	const run = await readRun(directory);
	const attempts = await report(directory, run);
	for (const attempt of attempts) {
		const source = run.attempts.find(
			(row) => row.attemptId === attempt.attemptId,
		);
		expect(attempt.phases.map((row) => row.durationMs)).toEqual(
			source?.phases.map((row) => row.durationMs),
		);
	}
	return attempts;
}

test(
	"one finish request spans two phases while only the active board redraws on both polls",
	mint({
		setup: async ({ scope }) => ({
			root: await temporaryDirectory(scope, "two boards"),
		}),
		exercise: ({ root }) =>
			playwright(root, "examples/activity/playwright.config.ts"),
		verify: async (_, { root }) => {
			const attempts = await rowsWithRecordedDurations(root);
			expect(attempts).toHaveLength(3);
			for (const [board, updates] of [
				["quiet", 0],
				["active", 2],
				["active with a missing sample", "missing"],
			] as const) {
				const attempt = attempts.find((row) =>
					row.title.includes(` > ${board} > `),
				);
				expect(attempt?.units).toEqual({
					requestStarts: "requests",
					boardUpdates: "renders",
					durationMs: "ms",
				});
				expect(attempt?.phases).toMatchObject([
					{ phase: "setup", requestStarts: 0, boardUpdates: 0 },
					{ phase: "exercise", requestStarts: 1, boardUpdates: 1 },
					{
						phase: "verify",
						requestStarts: 2,
						boardUpdates: updates,
						durationMs: expect.any(Number),
					},
					{ phase: "teardown", requestStarts: 0, boardUpdates: 1 },
				]);
			}
		},
	}),
	20_000,
);

test(
	"without observation the same dashboards finish with durations and no counts",
	mint({
		setup: ({ scope }) => temporaryDirectory(scope, "unobserved"),
		exercise: (root) =>
			playwright(root, "examples/activity/playwright.config.ts", "off"),
		verify: async (_, root) => {
			const attempts = await rowsWithRecordedDurations(root);
			expect(attempts).toHaveLength(3);
			for (const attempt of attempts) {
				expect(attempt.status).toBe("passed");
				expect(
					attempt.phases.find((row) => row.phase === "verify"),
				).toMatchObject({
					durationMs: expect.any(Number),
					requestStarts: "missing",
					boardUpdates: "missing",
				});
			}
		},
	}),
	20_000,
);

test(
	"a stalled counter leaves the assertion and retry intact, distinct from skipped and interrupted work",
	mint({
		setup: ({ scope }) => temporaryDirectory(scope, "failures"),
		exercise: (root) =>
			captureOutcome(() => playwright(root, "test/activity.config.ts")),
		verify: async (outcome, root) => {
			expect(failureOf(outcome)).toMatchObject({ code: 1 });
			const directory = await onlyRun(root);
			const run = await readRun(directory);
			const attempts = await report(directory, run);
			const retries = attempts.filter((row) =>
				row.title.includes("stalled sample"),
			);
			expect(retries).toHaveLength(2);
			const original = retries.find((row) => row.status === "failed");
			const failed = run.attempts.find(
				(row) => row.attemptId === original?.attemptId,
			);
			expect(failed?.results[0]?.error?.message).toContain("build status");
			expect(failed?.resources).toMatchObject([
				{ label: "close feed", release: { status: "passed" } },
			]);
			expect(
				original?.phases.find((row) => row.phase === "verify"),
			).toMatchObject({
				status: "failed",
				requestStarts: 0,
				boardUpdates: "missing",
			});
			const retry = retries.find((row) => row.status === "passed");
			expect(retry?.phases.find((row) => row.phase === "verify")).toMatchObject(
				{ boardUpdates: 0 },
			);
			const offline = attempts.find((row) =>
				row.title.includes("unavailable feed"),
			);
			expect(
				offline?.phases.find((row) => row.phase === "exercise")?.boardUpdates,
			).toBe("missing");
			expect(
				offline?.phases.find((row) => row.phase === "verify"),
			).toMatchObject({
				status: "skipped",
				requestStarts: "skipped",
				boardUpdates: "skipped",
			});
			expect(
				attempts.find((row) => row.title.includes("hard timeout"))?.status,
			).toBe("interrupted");
		},
	}),
	20_000,
);
