import { readRun } from "@continuous-excellence/testmints-js/node";

const directory = process.argv[2];
if (!directory) throw new Error("Supply a saved run directory");
const run = await readRun(directory);
if (run.incomplete)
	throw new Error(["Incomplete run", ...run.diagnostics].join("\n"));

const failedTests = new Set(
	run.testResults
		.filter((result) => result.status === "failed")
		.map((result) => result.testId),
);
const ranking = run.attempts.flatMap((attempt) => {
	if (attempt.status !== "passed" || failedTests.has(attempt.testId)) return [];
	const verification = attempt.phases.find((phase) => phase.phase === "verify");
	if (verification?.status !== "passed") return [];
	const { testId, attemptId, title } = attempt;
	return [{ testId, attemptId, title, durationMs: verification.durationMs }];
});
ranking.sort((a, b) => a.durationMs - b.durationMs);
console.log(JSON.stringify(ranking));
