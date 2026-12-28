import { execFile } from "node:child_process";
import { cp, readdir, readFile } from "node:fs/promises";
import { resolve } from "node:path";
import { promisify } from "node:util";
import type { ResourceScope, SetupTools, TestmintEvent } from "../src/index.js";
import { type RunnerResultEvent, readManifest } from "../src/reporting.js";
import type { SuiteTest } from "./fixtures/board-suite.case.js";
import type { ProfileTest } from "./fixtures/shared-login.case.js";
import type { AdminPages } from "./fixtures/template-disposal.case.js";
import { temporaryDirectory } from "./temporary-directory.js";

const run = promisify(execFile);

export async function onlyRun(root: string) {
	const entries = (await readdir(root)).filter((name) =>
		name.startsWith("run-"),
	);
	const [id] = entries;
	if (entries.length !== 1 || !id)
		throw new Error(`Expected one run in ${root}, found ${entries.join(", ")}`);
	return resolve(root, id);
}

// Observe the files directly when the writer or the reader is the subject.
export async function producerEvents(path: string): Promise<TestmintEvent[]> {
	return (await readFile(path, "utf8"))
		.trim()
		.split("\n")
		.map((line) => JSON.parse(line));
}

export async function runnerResults(
	directory: string,
): Promise<RunnerResultEvent[]> {
	return (await readFile(resolve(directory, "events", "runner.ndjson"), "utf8"))
		.trim()
		.split("\n")
		.map((line) => JSON.parse(line));
}

export async function recordingIn(root: string) {
	const directory = await onlyRun(root);
	const manifest = await readManifest(directory);
	const streams = await Promise.all(
		manifest.producerFiles.map((file) =>
			producerEvents(resolve(directory, "events", file)),
		),
	);
	return {
		manifest,
		events: streams.flat(),
		results: await runnerResults(directory),
	};
}

export function runVitest(outputDir: string, ...args: string[]) {
	return runVitestWith({}, outputDir, args);
}

export function runVitestWithConfig(
	config: string,
	outputDir: string,
	...args: string[]
) {
	return runVitestWith({}, outputDir, args, config);
}

export function runAdminPages(directory: string, suite: AdminPages) {
	return runVitestWith({ ADMIN_PAGES: JSON.stringify(suite) }, directory, [
		"test/fixtures/template-disposal.case.ts",
	]);
}

function runVitestWith(
	env: Record<string, string>,
	outputDir: string,
	args: string[],
	config = "test/fixtures/reporting.config.ts",
) {
	return run(
		process.execPath,
		["node_modules/vitest/vitest.mjs", "run", ...args, "--config", config],
		{ env: { ...process.env, ...env, TESTMINTS_VITEST_OUTPUT: outputDir } },
	);
}

export function recordVitestRun(
	scope: ResourceScope,
	expected: "passed" | "failed",
	...args: string[]
) {
	return recordVitestWith({}, scope, expected, args);
}

/** Record once per suite. Each attempt can damage its own copy. */
export const memberReportCopies = {
	shared: ({ scope }: { scope: ResourceScope }) =>
		recordVitestRun(scope, "passed", "test/fixtures/reporting.case.ts"),
	attempt: {
		before: async (original: string, { scope }: SetupTools) => {
			const directory = await temporaryDirectory(scope, "member report copy");
			await cp(original, directory, { recursive: true });
			return directory;
		},
	},
};

/** Record a suite made of these tests, in this order. */
export function recordSuite(
	scope: ResourceScope,
	expected: "passed" | "failed",
	suite: SuiteTest[],
) {
	const env = { BOARD_SUITE: JSON.stringify(suite) };
	return recordVitestWith(env, scope, expected, [
		"test/fixtures/board-suite.case.ts",
	]);
}

export function recordSeparateLogins(
	scope: ResourceScope,
	profiles: ProfileTest[],
) {
	return recordVitestWith(
		{ PROFILE_TESTS: JSON.stringify(profiles) },
		scope,
		"passed",
		["test/fixtures/shared-login.case.ts"],
	);
}

async function recordVitestWith(
	env: Record<string, string>,
	scope: ResourceScope,
	expected: "passed" | "failed",
	args: string[],
) {
	const runs = await temporaryDirectory(scope, "Vitest recordings");
	await expectExit(expected, runVitestWith(env, runs, args));
	return onlyRun(runs);
}

async function expectExit(
	expected: "passed" | "failed",
	running: Promise<unknown>,
) {
	try {
		await running;
	} catch (error) {
		const failed =
			error instanceof Error && "code" in error && error.code === 1;
		if (expected === "failed" && failed) return;
		throw error;
	}
	if (expected === "failed") throw new Error("Expected the run to fail");
}

export function playwrightRetry(
	scope: ResourceScope,
	title: string,
	repeats = 1,
) {
	return recordPlaywrightRun(scope, "passed", title, repeats);
}

/** Record matching tests, giving each a second attempt if it fails. */
export async function recordPlaywrightRun(
	scope: ResourceScope,
	expected: "passed" | "failed",
	title: string,
	repeats = 1,
) {
	const directory = await temporaryDirectory(scope, "Playwright recordings");
	const runs = resolve(directory, "runs");
	const running = run(
		process.execPath,
		[
			"node_modules/@playwright/test/cli.js",
			"test",
			"-c",
			"test/playwright.stopped.config.ts",
			"--grep",
			title,
			"--retries=1",
			`--repeat-each=${repeats}`,
			"--output",
			resolve(directory, "results"),
		],
		{ env: { ...process.env, TESTMINTS_STOPPED_OUTPUT: runs } },
	);
	await expectExit(expected, running);
	return onlyRun(runs);
}
