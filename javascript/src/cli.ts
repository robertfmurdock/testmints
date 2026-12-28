#!/usr/bin/env node

import { realpath } from "node:fs/promises";
import { resolve } from "node:path";
import { pathToFileURL } from "node:url";

import { readRun, type SavedRun } from "./node.js";
import type { RunnerResultEvent } from "./reporting.js";

function usage(): never {
	console.error("Usage: testmints inspect <artifact-dir>");
	process.exit(2);
}

function duration(durationMs: number): string {
	return `${Math.round(durationMs)} ms`;
}

function printRunner(result: RunnerResultEvent) {
	const detail = result.error ? ` — ${result.error.message}` : "";
	console.log(`  runner              ${result.status}${detail}`);
}

export async function inspect(directory: string): Promise<number> {
	let run: SavedRun;
	try {
		run = await readRun(directory);
	} catch (error) {
		console.error(`Cannot read Testmints manifest: ${String(error)}`);
		return 1;
	}
	const { manifest, attempts, testResults, diagnostics, incomplete, failed } =
		run;
	for (const diagnostic of diagnostics) console.error(diagnostic);
	for (const {
		title,
		attemptId,
		testId,
		status,
		phases,
		results,
	} of attempts) {
		const label =
			status === "failed" || status === "incomplete"
				? status.toUpperCase()
				: status;
		console.log(`${title} — ${label} [attempt ${attemptId}] [test ${testId}]`);
		for (const phase of phases) {
			const detail =
				phase.status === "failed"
					? ` — ${phase.error?.message ?? "failed"}`
					: phase.status === "skipped"
						? ` — ${phase.reason ?? "skipped"}`
						: "";
			console.log(
				`  ${phase.phase.padEnd(10)} ${duration(phase.durationMs).padStart(7)}  ${phase.status}${detail}`,
			);
		}
		for (const result of results) printRunner(result);
	}
	for (const result of testResults) {
		console.log(`${result.title} — ${result.status} [test ${result.testId}]`);
		printRunner(result);
	}
	if (manifest.verdict) {
		console.log(`Runner verdict: ${manifest.verdict}`);
	}
	if (incomplete) console.error("Testmints artifacts are incomplete.");
	return failed || incomplete ? 1 : 0;
}

const invokedPath = process.argv[1];
if (
	invokedPath !== undefined &&
	import.meta.url === pathToFileURL(await realpath(invokedPath)).href
) {
	if (process.argv[2] !== "inspect" || process.argv[3] === undefined) usage();
	process.exitCode = await inspect(resolve(process.argv[3]));
}
