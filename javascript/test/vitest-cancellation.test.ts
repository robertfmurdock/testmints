import { readdir, readFile } from "node:fs/promises";
import { resolve } from "node:path";
import { expect, test } from "vitest";
import { mint } from "../src/vitest.js";
import { captureOutcome, failureOf } from "./capture-outcome.js";
import { recordingIn, runVitestWithConfig } from "./saved-runs.js";
import { temporaryDirectory } from "./temporary-directory.js";

async function exportUntilTimeout(
	directory: string,
	mode: "default" | "record" | "quiet",
) {
	const result = await captureOutcome(() =>
		runVitestWithConfig(
			"test/fixtures/cancellation.config.ts",
			directory,
			"--mode",
			mode,
		),
	);
	const log = await readFile(resolve(directory, "actions.json"), "utf8");
	const attempt: unknown = JSON.parse(log);
	return { failure: failureOf(result), log: attempt };
}

test(
	"with reporting off and no cancellation policy, TestMints still exports and verifies after a Vitest timeout during setup",
	mint({
		setup: ({ scope }) => temporaryDirectory(scope, "legacy map exports"),
		exercise: (directory) => exportUntilTimeout(directory, "default"),
		verify: async ({ failure, log }, directory) => {
			expect(failure).toMatchObject({
				code: 1,
				stderr: expect.stringMatching(/timed out/i),
			});
			expect(log).toEqual({
				actions: ["opened", "exported Misty Isle", "verified", "closed"],
				execution: "passed",
			});
			expect(await readdir(directory)).toEqual(["actions.json"]);
		},
	}),
);

test(
	"with respect-runner and reporting off, a Vitest timeout during setup skips export and closes the map",
	mint({
		setup: ({ scope }) => temporaryDirectory(scope, "map exports"),
		exercise: (directory) => exportUntilTimeout(directory, "quiet"),
		verify: async ({ failure, log }, directory) => {
			expect(failure).toMatchObject({
				code: 1,
				stderr: expect.stringMatching(/timed out/i),
			});
			expect(log).toEqual({
				actions: ["opened", "closed"],
				execution: "failed",
			});
			expect(await readdir(directory)).toEqual(["actions.json"]);
		},
	}),
);

test(
	"with respect-runner and reporting on, the skipped export appears alongside Vitest's timeout",
	mint({
		setup: ({ scope }) => temporaryDirectory(scope, "recorded map exports"),
		exercise: (directory) => exportUntilTimeout(directory, "record"),
		verify: async ({ log, failure }, directory) => {
			expect(failure).toMatchObject({ code: 1 });
			expect(log).toEqual({
				actions: ["opened", "closed"],
				execution: "failed",
			});
			const { results, events } = await recordingIn(directory);
			expect(results).toMatchObject([
				{
					status: "failed",
					error: { message: expect.stringMatching(/timed out/i) },
				},
			]);
			expect(
				events.filter((event) => event.kind === "phase.end"),
			).toMatchObject([
				{ phase: "setup", status: "passed" },
				{ phase: "exercise", status: "skipped", reason: "runner cancelled" },
				{ phase: "verify", status: "skipped", reason: "runner cancelled" },
				{ phase: "teardown", status: "passed" },
			]);
			expect(events.at(-1)).toMatchObject({
				kind: "attempt.end",
				status: "failed",
			});
		},
	}),
);
