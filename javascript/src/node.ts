import { readFile } from "node:fs/promises";
import { basename, resolve } from "node:path";
import type { TestmintEvent } from "./core.js";
import {
	type RunManifest,
	type RunnerResultEvent,
	readManifest,
} from "./reporting.js";
import {
	type RunAttempt,
	type SharedPreparation,
	summarizeRun,
} from "./run-summary.js";

export type { AttemptResource, ResourceCost } from "./attempt-recording.js";
export type { RunAttempt, SharedPreparation } from "./run-summary.js";

export interface SavedRun {
	manifest: RunManifest;
	attempts: RunAttempt[];
	preparations: SharedPreparation[];
	testResults: RunnerResultEvent[];
	diagnostics: string[];
	incomplete: boolean;
	failed: boolean;
}

function decode(
	line: string,
	runId: string,
): TestmintEvent | RunnerResultEvent {
	const event: TestmintEvent | RunnerResultEvent = JSON.parse(line);
	if (event.v !== 1) throw new Error(`Unsupported event version ${event.v}`);
	if (
		event.runId !== runId ||
		typeof event.testId !== "string" ||
		typeof event.title !== "string" ||
		typeof event.timestamp !== "string" ||
		("error" in event &&
			(typeof event.error?.message !== "string" ||
				typeof event.error.name !== "string")) ||
		("status" in event &&
			!["passed", "failed", "skipped"].includes(event.status))
	)
		throw new Error("Invalid event");
	if (event.kind === "runner.result") {
		if (
			!event.status ||
			(event.attemptId !== undefined && typeof event.attemptId !== "string")
		)
			throw new Error("Invalid runner result");
		return event;
	}
	if (
		typeof event.attemptId !== "string" ||
		typeof event.producerId !== "string" ||
		!Number.isSafeInteger(event.seq)
	)
		throw new Error("Invalid attempt identity");
	switch (event.kind) {
		case "attempt.start":
			return event;
		case "shared.prepare":
			if (
				typeof event.preparationId === "string" &&
				(event.status === "passed" || event.status === "failed") &&
				Number.isFinite(event.durationMs) &&
				event.durationMs >= 0
			)
				return event;
			break;
		case "shared.use":
			if (
				typeof event.preparationId === "string" &&
				(event.mode === "wait" || event.mode === "reuse") &&
				Number.isFinite(event.waitMs) &&
				event.waitMs >= 0
			)
				return event;
			break;
		case "resource.start":
		case "resource.end":
			if (
				(event.preparationId !== undefined &&
					typeof event.preparationId !== "string") ||
				!Number.isSafeInteger(event.resourceId) ||
				typeof event.label !== "string" ||
				!["acquire", "release", "defer"].includes(event.operation)
			)
				break;
			if (
				event.kind === "resource.start" ||
				((event.status === "passed" || event.status === "failed") &&
					Number.isFinite(event.durationMs) &&
					event.durationMs >= 0)
			)
				return event;
			break;
		case "attempt.end":
			if (event.status === "passed" || event.status === "failed") return event;
			break;
		case "phase.start":
		case "phase.end":
			if (!["setup", "exercise", "verify", "teardown"].includes(event.phase))
				throw new Error("Invalid phase name");
			if (event.kind === "phase.start") return event;
			if (
				event.status &&
				Number.isFinite(event.durationMs) &&
				event.durationMs >= 0 &&
				(event.reason === undefined || typeof event.reason === "string")
			)
				return event;
	}
	throw new Error("Invalid event");
}

async function loadManifest(directory: string) {
	const manifest = await readManifest(directory);
	if (manifest.v !== 1)
		throw new Error(`Unsupported manifest version ${manifest.v}`);
	if (
		typeof manifest.runId !== "string" ||
		!["running", "complete", "incomplete"].includes(manifest.status) ||
		(manifest.verdict !== undefined &&
			!["passed", "failed", "timedout", "interrupted"].includes(
				manifest.verdict,
			)) ||
		!Array.isArray(manifest.producerFiles) ||
		!manifest.producerFiles.every(
			(file) => typeof file === "string" && basename(file) === file,
		) ||
		!Array.isArray(manifest.failureFiles) ||
		!manifest.failureFiles.every((file) => typeof file === "string")
	)
		throw new Error("Invalid Testmints manifest");

	return manifest;
}

async function* readEvents(
	directory: string,
	manifest: RunManifest,
	diagnostics: string[],
) {
	for (const file of ["runner.ndjson", ...manifest.producerFiles]) {
		let text: string;
		try {
			text = await readFile(resolve(directory, "events", file), "utf8");
		} catch (error) {
			diagnostics.push(`Cannot read ${file}: ${String(error)}`);
			continue;
		}
		for (const [index, line] of text.split("\n").entries()) {
			if (!line) continue;

			try {
				yield decode(line, manifest.runId);
			} catch (error) {
				diagnostics.push(`${file}:${index + 1}: ${String(error)}`);
			}
		}
	}
}

/** Read a saved run without loading a runner. An unreadable or unsupported manifest rejects. */
export async function readRun(directory: string): Promise<SavedRun> {
	const manifest = await loadManifest(directory);
	const diagnostics: string[] = [];
	const { attempts, preparations, testResults } = await summarizeRun(
		readEvents(directory, manifest, diagnostics),
		diagnostics,
	);
	const incomplete =
		diagnostics.length > 0 ||
		manifest.status !== "complete" ||
		manifest.failureFiles.length > 0;
	const failed =
		manifest.verdict === undefined
			? attempts.some((a) => a.status === "failed") ||
				testResults.some((r) => r.status === "failed")
			: manifest.verdict !== "passed";
	return {
		manifest,
		preparations,
		attempts,
		testResults,
		diagnostics,
		incomplete,
		failed,
	};
}
