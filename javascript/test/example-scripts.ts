import { execFile } from "node:child_process";
import { copyFile, writeFile } from "node:fs/promises";
import { resolve } from "node:path";
import { promisify } from "node:util";
import type { ResourceScope, TestmintEvent } from "../src/index.js";
import { readManifest } from "../src/reporting.js";
import { producerEvents } from "./saved-runs.js";
import { temporaryDirectory } from "./temporary-directory.js";

const exec = promisify(execFile);

export interface Timing {
	title: string;
	setupMs: number;
	exerciseMs?: number;
	verifyMs: number;
	teardownMs?: number;
	/** Where the test sits in a flat suite, to tell apart tests that share a title. */
	position?: number;
	/** When the attempt began, relative to the start of the recording. */
	startsAtMs?: number;
}

// Change only measured times. The adapters supply the identities, skips and outcomes.
export async function setTimings(directory: string, timings: Timing[]) {
	const { producerFiles } = await readManifest(directory);
	const pending = new Set(timings);
	for (const file of producerFiles) {
		const path = resolve(directory, "events", file);
		const events = await producerEvents(path);
		for (const event of events) {
			if (event.kind !== "phase.end" || event.status !== "passed") continue;
			const timing = timings.find((t) => isFor(t, event));
			if (!timing) throw new Error(`Unexpected scenario: ${event.title}`);
			if (event.phase === "verify") pending.delete(timing);
			const durations = {
				setup: timing.setupMs,
				exercise: timing.exerciseMs ?? 1,
				verify: timing.verifyMs,
				teardown: timing.teardownMs ?? 0,
			};
			event.durationMs = durations[event.phase];
		}
		for (const timing of timings) setClock(events, timing);
		const lines = events.map((event) => JSON.stringify(event));
		await writeFile(path, `${lines.join("\n")}\n`);
	}
	for (const timing of pending)
		throw new Error(`No successful verification for ${timing.title}`);
}

function isFor({ title, position }: Timing, event: TestmintEvent) {
	if (!event.title.endsWith(title)) return false;
	return position === undefined || event.testId.endsWith(`_${position}`);
}

function setClock(events: TestmintEvent[], timing: Timing) {
	if (timing.startsAtMs === undefined) return;
	let now = Date.UTC(2026, 0) + timing.startsAtMs;
	for (const event of events) {
		if (!isFor(timing, event)) continue;
		if (event.kind === "phase.end") now += event.durationMs;
		event.timestamp = new Date(now).toISOString();
	}
}

const tsc = resolve("node_modules/.bin/tsc");

export async function installExamplePackage(scope: ResourceScope) {
	const staging = await temporaryDirectory(scope, "package staging");
	const consumer = await temporaryDirectory(scope, "standalone consumer");
	await exec(tsc, [
		"-p",
		"tsconfig.build.json",
		"--outDir",
		resolve(staging, "dist"),
	]);
	await copyFile("package.json", resolve(staging, "package.json"));
	const env = { ...process.env, npm_config_cache: resolve(staging, "cache") };
	const { stdout } = await exec(
		"npm",
		["pack", "--silent", "--ignore-scripts"],
		{ cwd: staging, env },
	);
	await exec(
		"npm",
		[
			"install",
			"--offline",
			"--ignore-scripts",
			"--no-audit",
			"--no-fund",
			resolve(staging, stdout.trim()),
		],
		{ cwd: consumer, env },
	);
	return consumer;
}

/** Compile an example against the packed library, as a separate project would. */
export async function compileExample<Report = unknown>(
	scope: ResourceScope,
	name: "rank" | "compare",
) {
	const consumer = await installExamplePackage(scope);
	await copyFile(`examples/${name}.mts`, resolve(consumer, `${name}.mts`));
	await exec(
		tsc,
		[
			"--strict",
			"--module",
			"nodenext",
			"--types",
			"node",
			"--typeRoots",
			resolve("node_modules/@types"),
			`${name}.mts`,
		],
		{ cwd: consumer },
	);
	const script = resolve(consumer, `${name}.mjs`);
	return async (...args: string[]): Promise<Report> => {
		const { stdout } = await exec(process.execPath, [script, ...args]);
		return JSON.parse(stdout);
	};
}
