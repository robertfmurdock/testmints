import { readFile, writeFile } from "node:fs/promises";
import { resolve } from "node:path";
import { expect } from "vitest";
import type { ResourceScope, TestmintEvent } from "../src/index.js";
import { readManifest } from "../src/reporting.js";
import { compileExample, setTimings, type Timing } from "./example-scripts.js";
import type { SuiteTest } from "./fixtures/board-suite.case.js";
import { producerEvents, recordSuite } from "./saved-runs.js";

type PhaseName = "setup" | "exercise" | "verify" | "teardown";

interface Summary {
	medianMs: number;
	minMs: number;
	maxMs: number;
}

interface Change {
	before: Summary;
	after: Summary;
	deltaMs: number;
}

interface Comparison {
	workload: {
		incompleteRuns: { runId: string; diagnostics: string[] }[];
		added: string[];
		removed: string[];
		notCompared: {
			title: string;
			reason: string;
			before: string[];
			after: string[];
		}[];
	};
	ranking: {
		title: string;
		setup: Change;
		exercise: Change;
		verify: Change;
		teardown: Change;
		total: Change;
	}[];
	summedWork: Change;
	elapsed: string;
}

interface Sides<Run> {
	before: Run;
	after: Run;
}

/** A title alone passes. Give durations when the example depends on them. */
type PlannedTest = string | SuiteTest | Timing;

export async function compileComparison(scope: ResourceScope) {
	const compareScript = await compileExample<Comparison>(scope, "compare");
	const compare = ({ before, after }: Sides<string | string[]>) =>
		compareScript(
			...[before].flat().flatMap((run) => ["--before", run]),
			...[after].flat().flatMap((run) => ["--after", run]),
		);
	return { compareScript, compare };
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

/** Leave the recording as it was when its first test began verifying. */
export function interruptDuringFirstTest(directory: string) {
	return interruptAfter(directory, (events) =>
		events.findIndex(
			(event) => event.kind === "phase.start" && event.phase === "verify",
		),
	);
}

/** Leave the first attempt without its phases or ending, before later attempts complete. */
export async function interruptFirstAttempt(directory: string) {
	const { path, events } = await onlyProducer(directory);
	const first = events.find((event) => event.kind === "attempt.start");
	if (!first) throw new Error("Expected an attempt to start");
	const kept = events.filter(
		(event) =>
			event.attemptId !== first.attemptId || event.kind === "attempt.start",
	);
	await writeFile(
		path,
		`${kept.map((event) => JSON.stringify(event)).join("\n")}\n`,
	);
}

/** Remove recorded runner results, leaving only the attempt outcomes. */
export async function dropRunnerResults(directory: string) {
	await writeFile(resolve(directory, "events", "runner.ndjson"), "");
}

/** Add a skipped runner result for the first test while leaving earlier results intact. */
export function addSkippedRunnerResult(directory: string) {
	return addRunnerResult(directory, "skipped");
}

/** Add a failed runner result for the first test while leaving earlier results intact. */
export function addFailedRunnerResult(directory: string) {
	return addRunnerResult(directory, "failed");
}

async function addRunnerResult(
	directory: string,
	status: "failed" | "skipped",
) {
	const path = resolve(directory, "events", "runner.ndjson");
	const results = (await readFile(path, "utf8"))
		.trim()
		.split("\n")
		.map((line) => JSON.parse(line));
	const [first] = results;
	if (!first) throw new Error("Expected a runner result");
	const added = { ...first, status };
	await writeFile(
		path,
		`${[...results, added].map((result) => JSON.stringify(result)).join("\n")}\n`,
	);
}

/** Mark the recorded runner result skipped while leaving its attempt events intact. */
export async function skipRunnerResult(directory: string) {
	const path = resolve(directory, "events", "runner.ndjson");
	const results = (await readFile(path, "utf8"))
		.trim()
		.split("\n")
		.map((line) => JSON.parse(line));
	const skipped = results.map((result) => ({
		...result,
		status: "skipped",
	}));
	await writeFile(
		path,
		`${skipped.map((result) => JSON.stringify(result)).join("\n")}\n`,
	);
}

/** Append the start of a later attempt for the first test, leaving it incomplete. */
export async function startIncompleteAttempt(directory: string) {
	const { path, events, lines } = await onlyProducer(directory);
	const first = events.find((event) => event.kind === "attempt.start");
	if (!first) throw new Error("Expected an attempt to start");
	const lastSeq = Math.max(
		...events.map((event) => ("seq" in event ? event.seq : 0)),
	);
	await writeFile(
		path,
		`${[
			...lines,
			JSON.stringify({
				...first,
				attemptId: "incomplete-attempt",
				seq: lastSeq + 1,
				timestamp: new Date().toISOString(),
			}),
		].join("\n")}\n`,
	);
}

/** Make the first attempt look like it passed before the later failed attempt. */
export async function passFirstAttempt(directory: string) {
	const { path, events } = await onlyProducer(directory);
	const first = events.find((event) => event.kind === "attempt.start");
	if (!first) throw new Error("Expected an attempt to start");
	const updated = events.map((event) =>
		event.attemptId === first.attemptId &&
		(event.kind === "phase.end" || event.kind === "attempt.end")
			? { ...event, status: "passed" as const }
			: event,
	);
	await writeFile(
		path,
		`${updated.map((event) => JSON.stringify(event)).join("\n")}\n`,
	);
}

/** Leave the recording as it was just after its second attempt started. */
export function interruptSecondAttempt(directory: string) {
	return interruptAfter(directory, (events) => {
		const attempts = events.flatMap((event, index) =>
			event.kind === "attempt.start" ? [index] : [],
		);
		return attempts[1] ?? -1;
	});
}

async function interruptAfter(
	directory: string,
	eventIndex: (events: TestmintEvent[]) => number,
) {
	const { path, events, lines } = await onlyProducer(directory);
	const index = eventIndex(events);
	if (index < 0) throw new Error("Expected an event to interrupt after");
	await writeFile(path, `${lines.slice(0, index + 1).join("\n")}\n`);
	await writeFile(resolve(directory, "events", "runner.ndjson"), "");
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
	lines[verified] = '{"v":';
	await writeFile(path, `${lines.join("\n")}\n`);
}

/** Change the first ending of a phase. */
async function rewriteEndedPhase(
	directory: string,
	from: PhaseName,
	changes: { phase?: PhaseName; status?: "failed" },
) {
	const { path, events, lines } = await onlyProducer(directory);
	const ended = events.findIndex(
		(event) => event.kind === "phase.end" && event.phase === from,
	);
	const event = events[ended];
	if (!event) throw new Error(`Expected ${from} to end`);
	lines[ended] = JSON.stringify({ ...event, ...changes });
	await writeFile(path, `${lines.join("\n")}\n`);
}

/** End a phase under another phase's name, leaving the original phase missing. */
export function relabelEndedPhase(
	directory: string,
	from: PhaseName,
	to: PhaseName,
) {
	return rewriteEndedPhase(directory, from, { phase: to });
}

/** Mark a phase failed while its attempt still says it passed. */
export function failEndedPhase(directory: string, phase: PhaseName) {
	return rewriteEndedPhase(directory, phase, { status: "failed" });
}

/** Add a 25 ms passed setup ending to an otherwise passed attempt. */
export async function addExtraSetupPhase(directory: string) {
	const { path, events } = await onlyProducer(directory);
	const setupEnd = events.find(
		(event) => event.kind === "phase.end" && event.phase === "setup",
	);
	const attemptEndIndex = events.findIndex(
		(event) => event.kind === "attempt.end",
	);
	const attemptEnd = events[attemptEndIndex];
	if (!setupEnd || !attemptEnd || attemptEnd.kind !== "attempt.end")
		throw new Error("Expected setup and attempt end events");
	const updated = [
		...events.slice(0, attemptEndIndex),
		{ ...setupEnd, durationMs: 25, seq: attemptEnd.seq },
		{ ...attemptEnd, seq: attemptEnd.seq + 1 },
		...events.slice(attemptEndIndex + 1),
	];
	await writeFile(
		path,
		`${updated.map((event) => JSON.stringify(event)).join("\n")}\n`,
	);
}

/** Recorded titles start with the file. */
export function titled(title: string) {
	return expect.stringMatching(new RegExp(`\\.ts > ${title}$`));
}
