import { existsSync, realpathSync } from "node:fs";
import { parseArgs } from "node:util";
import type {
	RunAttempt,
	SavedRun,
} from "@continuous-excellence/testmints-js/node";

type Outcome = RunAttempt["status"] | "retried" | "passed without timings";
type Presence = Outcome | "absent" | "unknown" | "several tests";
type Phase = Pick<
	RunAttempt["phases"][number],
	"phase" | "durationMs" | "status"
>;

// Only these observations from readRun decide which tests can be compared.
export interface ComparisonRun {
	manifest: Pick<SavedRun["manifest"], "runId">;
	incomplete: boolean;
	diagnostics: string[];
	attempts: (Pick<RunAttempt, "title" | "testId" | "status"> & {
		phases: Phase[];
	})[];
	testResults: Pick<
		SavedRun["testResults"][number],
		"title" | "testId" | "status"
	>[];
}

interface RecordedTest {
	title: string;
	outcome: Outcome;
	phases: Phase[];
}

interface RecordedRun {
	saved: ComparisonRun;
	tests: RecordedTest[];
}

// Earlier Node 22 versions do not expose import.meta.main.
if (
	import.meta.main ??
	(process.argv[1] &&
		process.argv[1] !== "-" &&
		existsSync(process.argv[1]) &&
		realpathSync(process.argv[1]) === import.meta.filename)
) {
	const { values } = parseArgs({
		options: {
			before: { type: "string", multiple: true },
			after: { type: "string", multiple: true },
		},
	});
	if (!values.before || !values.after)
		throw new Error("Supply --before and --after run directories");

	const { readRun } = await import("@continuous-excellence/testmints-js/node");
	const savedBefore = await Promise.all(values.before.map(readRun));
	const savedAfter = await Promise.all(values.after.map(readRun));
	console.log(JSON.stringify(compare(savedBefore, savedAfter), null, 2));
}

export function compare(
	savedBefore: ComparisonRun[],
	savedAfter: ComparisonRun[],
) {
	if (savedBefore.length === 0 || savedAfter.length === 0)
		throw new Error("Supply at least one run on each side");
	const before = savedBefore.map(recordedRun);
	const after = savedAfter.map(recordedRun);

	const workload = compareWorkload(before, after);
	const total = (run: RecordedRun) => summedWork(run, workload.compared);
	const ranking = workload.compared
		.map((title) => comparePhases(title, before, after))
		.sort((a, b) => a.setup.deltaMs - b.setup.deltaMs);
	const { incompleteRuns, added, removed, notCompared } = workload;
	return {
		workload: { incompleteRuns, added, removed, notCompared },
		ranking,
		summedWork: change(before.map(total), after.map(total)),
		// Phase timings leave out runner startup, hooks and overlap between tests.
		elapsed: "unknown",
	};
}

// Read each test once, however many attempts and results it left behind.

function recordedRun(saved: ComparisonRun): RecordedRun {
	const titles = new Map<string, string>();
	for (const { testId, title } of [...saved.attempts, ...saved.testResults])
		if (!titles.has(testId)) titles.set(testId, title);
	const tests = Array.from(titles, ([testId, title]) => ({
		title,
		outcome: outcomeOf(saved, testId),
		phases: saved.attempts.find((a) => a.testId === testId)?.phases ?? [],
	}));
	return { saved, tests };
}

function outcomeOf(saved: ComparisonRun, testId: string): Outcome {
	const attempts = saved.attempts.filter((a) => a.testId === testId);
	const results = saved.testResults.filter((r) => r.testId === testId);
	if (results.some((r) => r.status === "failed")) return "failed";
	const lastCompleted = attempts
		.filter((a) => a.status !== "incomplete")
		.at(-1);
	if (lastCompleted?.status === "failed") return "failed";
	if (results.some((r) => r.status === "skipped")) return "skipped";
	if (attempts.length > 1) return lastCompleted ? "retried" : "incomplete";
	const recorded = attempts[0] ?? results[0];
	if (recorded?.status !== "passed") return recorded?.status ?? "incomplete";
	const phases = attempts[0]?.phases ?? [];
	const expectedPhases = ["setup", "exercise", "verify", "teardown"];
	const timed =
		phases.length === expectedPhases.length &&
		expectedPhases.every((name) =>
			phases.some((phase) => phase.phase === name && phase.status === "passed"),
		);
	return timed ? "passed" : "passed without timings";
}

// Decide which tests did the same job in every run.

function compareWorkload(before: RecordedRun[], after: RecordedRun[]) {
	const runs = [...before, ...after];
	const added: string[] = [];
	const removed: string[] = [];
	const notCompared: object[] = [];
	const compared: string[] = [];
	for (const title of new Set(runs.flatMap((r) => r.tests.map(titleOf)))) {
		const outcomes = {
			before: before.map((run) => presenceIn(run, title)),
			after: after.map((run) => presenceIn(run, title)),
		};
		const isNew = outcomes.before.every(isAbsent);
		const isGone = outcomes.after.every(isAbsent);
		const reason = reasonFor([
			...(isNew ? [] : outcomes.before),
			...(isGone ? [] : outcomes.after),
		]);
		if (reason) notCompared.push({ title, reason, ...outcomes });
		else if (isNew) added.push(title);
		else if (isGone) removed.push(title);
		else compared.push(title);
	}
	const incompleteRuns = runs
		.filter(({ saved }) => saved.incomplete)
		.map(({ saved }) => ({
			runId: saved.manifest.runId,
			diagnostics: saved.diagnostics,
		}));
	return { incompleteRuns, added, removed, notCompared, compared };
}

function presenceIn(run: RecordedRun, title: string): Presence {
	const [test, ...others] = testsNamed(run, title);
	if (others.length > 0) return "several tests";
	if (test) return test.outcome;
	if (run.saved.incomplete) return "unknown";
	return "absent";
}

function reasonFor(presences: Presence[]) {
	// The first matching reason leads the report. Both sides still show every outcome.
	const reasons: [Presence, string][] = [
		["several tests", "several tests share this title"],
		["failed", "failed in at least one run"],
		["skipped", "skipped in at least one run"],
		["retried", "retried in at least one run"],
		["absent", "missing from at least one run"],
		["incomplete", "interrupted in at least one run"],
		["passed without timings", "lacks phase timings in at least one run"],
		["unknown", "unknown in an interrupted run"],
	];
	return reasons.find(([presence]) => presences.includes(presence))?.[1];
}

function isAbsent(presence: Presence) {
	return presence === "absent";
}

function titleOf(test: RecordedTest) {
	return test.title;
}

// Known limit: titles omit the Vitest project, so runs of different projects can match.
// Recording the project with each result would remove this.
function testsNamed(run: RecordedRun, title: string) {
	return run.tests.filter((test) => test.title === title);
}

// Measure the tests that can be compared.

// Known limit: phase and total summaries take medians independently across repeated runs,
// so displayed phase medians need not add up to the reported total median. Deriving one from
// the other or showing per-run phase sums would remove this.
function comparePhases(
	title: string,
	before: RecordedRun[],
	after: RecordedRun[],
) {
	const changeIn = (measure: Phase["phase"] | "total") => {
		const samples = (side: RecordedRun[]) =>
			side
				.flatMap((run) => testsNamed(run, title))
				.map((test) => durationMs(test, measure));
		return change(samples(before), samples(after));
	};
	return {
		title,
		setup: changeIn("setup"),
		exercise: changeIn("exercise"),
		verify: changeIn("verify"),
		teardown: changeIn("teardown"),
		total: changeIn("total"),
	};
}

function summedWork(run: RecordedRun, compared: string[]) {
	return sum(
		run.tests
			.filter((test) => compared.includes(test.title))
			.map((test) => durationMs(test, "total")),
	);
}

function durationMs(test: RecordedTest, measure: Phase["phase"] | "total") {
	return sum(
		test.phases
			.filter(({ phase }) => measure === "total" || measure === phase)
			.map((phase) => phase.durationMs),
	);
}

function change(beforeSamples: number[], afterSamples: number[]) {
	const before = summarize(beforeSamples);
	const after = summarize(afterSamples);
	return { before, after, deltaMs: after.medianMs - before.medianMs };
}

function summarize(samples: number[]) {
	const sorted = [...samples].sort((a, b) => a - b);
	// An even number of samples has two in the middle. Average them.
	const lower = Math.floor((sorted.length - 1) / 2);
	const upper = Math.floor(sorted.length / 2);
	const middle = sorted.slice(lower, upper + 1);
	return {
		medianMs: sum(middle) / middle.length,
		minMs: Math.min(...samples),
		maxMs: Math.max(...samples),
	};
}

function sum(durations: number[]) {
	return durations.reduce((total, ms) => total + ms, 0);
}
