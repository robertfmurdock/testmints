import { readFile, writeFile } from "node:fs/promises";
import { resolve } from "node:path";
import { expect } from "vitest";
import type { ComparisonRun, compare } from "../examples/compare.mjs";
import type { ResourceScope } from "../src/index.js";
import { readManifest } from "../src/reporting.js";
import { compileExample, setTimings, type Timing } from "./example-scripts.js";
import type { SuiteTest } from "./fixtures/board-suite.case.js";
import { producerEvents, recordSuite } from "./saved-runs.js";

type Comparison = ReturnType<typeof compare>;

interface Sides<Run> {
	before: Run;
	after: Run;
}

/** A title alone passes. Give durations when the example depends on them. */
type PlannedTest = string | SuiteTest | Timing;

export async function compileComparison(scope: ResourceScope) {
	const compareScript = await compileExample<Comparison>(scope, "compare");
	const compareDirectories = ({ before, after }: Sides<string | string[]>) =>
		compareScript(
			...[before].flat().flatMap((run) => ["--before", run]),
			...[after].flat().flatMap((run) => ["--after", run]),
		);
	return { compareScript, compareDirectories };
}

/** Record one run on each side, with the tests in the order given. */
export async function recordRuns(
	scope: ResourceScope,
	plans: Sides<PlannedTest[]>,
): Promise<Sides<string>> {
	const [before, after] = await Promise.all([
		recordRun(scope, plans.before),
		recordRun(scope, plans.after),
	]);
	return { before, after };
}

/** Record several runs on each side. */
export async function recordRepeatedRuns(
	scope: ResourceScope,
	plans: Sides<PlannedTest[][]>,
): Promise<Sides<string[]>> {
	const record = (tests: PlannedTest[]) => recordRun(scope, tests);
	const [before, after] = await Promise.all([
		Promise.all(plans.before.map(record)),
		Promise.all(plans.after.map(record)),
	]);
	return { before, after };
}

async function recordRun(scope: ResourceScope, tests: PlannedTest[]) {
	const suite = tests.map((test): SuiteTest => {
		if (typeof test === "string") return { title: test, behavior: "passes" };
		if ("behavior" in test) return test;
		return { title: test.title, behavior: "passes" };
	});
	const fails = suite.some((test) => test.behavior === "fails every attempt");
	const directory = await recordSuite(
		scope,
		fails ? "failed" : "passed",
		suite,
	);
	const timings = tests.flatMap((test, position) =>
		typeof test === "object" && "setupMs" in test
			? [{ ...test, position }]
			: [],
	);
	if (timings.length > 0) await setTimings(directory, timings);
	return directory;
}

async function onlyProducer(directory: string) {
	const [file, ...others] = (await readManifest(directory)).producerFiles;
	if (!file || others.length > 0) throw new Error("Expected one producer");
	const path = resolve(directory, "events", file);
	const events = await producerEvents(path);
	const lines = (await readFile(path, "utf8")).trim().split("\n");
	return { path, events, lines };
}

export async function dropRunnerResults(directory: string) {
	await writeFile(resolve(directory, "events", "runner.ndjson"), "");
}

/** Leave the recording as it was when its first test began verifying. */
export async function interruptDuringFirstTest(directory: string) {
	const { path, events, lines } = await onlyProducer(directory);
	const index = events.findIndex(
		(event) => event.kind === "phase.start" && event.phase === "verify",
	);
	if (index < 0) throw new Error("Expected an event to interrupt after");
	await writeFile(path, `${lines.slice(0, index + 1).join("\n")}\n`);
	await dropRunnerResults(directory);
	const manifest = await readManifest(directory);
	await writeFile(
		resolve(directory, "manifest.json"),
		JSON.stringify({ ...manifest, status: "running", verdict: undefined }),
	);
}

/** Make the first verification's event unreadable. */
export async function damageFirstVerification(directory: string) {
	const { path, events, lines } = await onlyProducer(directory);
	const verified = events.findIndex(
		(event) => event.kind === "phase.end" && event.phase === "verify",
	);
	if (verified < 0) throw new Error("Expected a verification event");
	lines[verified] = '{"v":';
	await writeFile(path, `${lines.join("\n")}\n`);
}

/** Recorded titles start with the file. */
export function titled(title: string) {
	return expect.stringMatching(new RegExp(`\\.ts > ${title}$`));
}

type AttemptStatus = ComparisonRun["attempts"][number]["status"];
type RunnerStatus = ComparisonRun["testResults"][number]["status"];

interface History {
	title: string;
	attempts: AttemptStatus[];
	results: RunnerStatus[];
}

type Phase = ComparisonRun["attempts"][number]["phases"][number];

/** A title alone stands for one timed pass. List attempts and runner results independently. */
export function savedRun(
	runId: string,
	...tests: (string | Timing | History)[]
): ComparisonRun {
	const attempts: ComparisonRun["attempts"] = [];
	const testResults: ComparisonRun["testResults"] = [];
	for (const [index, test] of tests.entries()) {
		const example = typeof test === "string" ? { title: test } : test;
		const identity = { title: example.title, testId: String(index) };
		const statuses =
			"attempts" in example ? example.attempts : ["passed" as const];
		const results =
			"results" in example ? example.results : ["passed" as const];
		for (const status of results) testResults.push({ ...identity, status });
		for (const status of statuses)
			attempts.push({
				...identity,
				status,
				phases:
					status === "passed"
						? passedPhases("setupMs" in example ? example : {})
						: [],
			});
	}
	return {
		manifest: { runId },
		attempts,
		testResults,
		incomplete: attempts.some((a) => a.status === "incomplete"),
		diagnostics: [],
	};
}

function passedPhases({
	setupMs = 1,
	exerciseMs = 1,
	verifyMs = 1,
	teardownMs = 0,
}: Partial<Timing>): Phase[] {
	return [
		{ phase: "setup", status: "passed", durationMs: setupMs },
		{ phase: "exercise", status: "passed", durationMs: exerciseMs },
		{ phase: "verify", status: "passed", durationMs: verifyMs },
		{ phase: "teardown", status: "passed", durationMs: teardownMs },
	];
}
