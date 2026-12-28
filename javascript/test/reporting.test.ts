import { execFile } from "node:child_process";
import { mkdir, readFile, rm, symlink, writeFile } from "node:fs/promises";
import { resolve } from "node:path";
import { promisify } from "node:util";

import { afterAll, expect, test } from "vitest";
import type { ResourceScope } from "../src/index.js";

import { readManifest } from "../src/reporting.js";
import { createMint, mint } from "../src/vitest.js";
import { TestmintsReporter } from "../src/vitest-reporter.js";
import { captureInspector } from "./capture-inspector.js";
import { captureReportingErrors } from "./capture-reporting-errors.js";
import {
	memberReportCopies,
	producerEvents,
	recordingIn,
	recordSuite,
	recordVitestRun,
	runnerResults,
	runVitest,
	runVitestWithConfig,
} from "./saved-runs.js";
import { temporaryDirectory } from "./temporary-directory.js";

test(
	"Testmints saves one complete phase timeline alongside the native test result",
	mint({
		setup: ({ scope }) => temporaryDirectory(scope, "Vitest recordings"),
		exercise: (directory) =>
			runVitest(directory, "test/fixtures/reporting.case.ts"),
		verify: async ({ stdout }, directory) => {
			expect(stdout).toContain("test/fixtures/reporting.case.ts");
			const { manifest, events, results } = await recordingIn(directory);
			expect(manifest.status).toBe("complete");
			expect(manifest.verdict).toBe("passed");
			expect(manifest.producerFiles).toHaveLength(1);
			expect(events).toMatchObject([
				{ kind: "attempt.start" },
				{ kind: "phase.start", phase: "setup" },
				{ kind: "phase.end", phase: "setup" },
				{ kind: "phase.start", phase: "exercise" },
				{ kind: "phase.end", phase: "exercise" },
				{ kind: "phase.start", phase: "verify" },
				{ kind: "phase.end", phase: "verify" },
				{ kind: "phase.start", phase: "teardown" },
				{ kind: "phase.end", phase: "teardown" },
				{ kind: "attempt.end", status: "passed" },
			]);
			expect(results).toMatchObject([
				{
					kind: "runner.result",
					testId: events[0]?.testId,
					title: events[0]?.title,
					status: "passed",
				},
			]);
		},
	}),
);

test(
	"an explicit empty reporters list keeps Vitest quiet while Testmints still records the run",
	mint({
		setup: ({ scope }) => temporaryDirectory(scope, "quiet Vitest run"),
		exercise: (directory) =>
			runVitestWithConfig(
				"test/fixtures/reporting.no-reporters.config.ts",
				directory,
				"test/fixtures/reporting.case.ts",
			),
		verify: async ({ stdout, stderr }, directory) => {
			expect(stdout).toBe("");
			expect(stderr).toBe("");
			const { manifest, results } = await recordingIn(directory);
			expect(manifest.status).toBe("complete");
			expect(results).toMatchObject([
				{
					status: "passed",
					title: expect.stringContaining("test/fixtures/reporting.case.ts"),
				},
			]);
		},
	}),
);

test(
	"configured reporters replace the default and each runs once alongside Testmints",
	mint({
		setup: ({ scope }) => temporaryDirectory(scope, "configured reporters run"),
		exercise: (directory) =>
			runVitestWithConfig(
				"test/fixtures/reporting.reporters.config.ts",
				directory,
				"test/fixtures/reporting.case.ts",
			),
		verify: async ({ stdout, stderr }, directory) => {
			expect(stdout).toBe(
				"first configured reporter ran\nsecond configured reporter ran\n",
			);
			expect(stderr).toBe("");
			const { manifest, results } = await recordingIn(directory);
			expect(manifest.status).toBe("complete");
			expect(results).toMatchObject([
				{
					status: "passed",
					title: expect.stringContaining("test/fixtures/reporting.case.ts"),
				},
			]);
		},
	}),
);

test(
	"Testmints records file-qualified titles for minted attempts and skipped results",
	mint({
		setup: ({ scope }) =>
			writeNestedSuite(scope, {
				files: ["alpha.case.ts", "beta.case.ts"],
				suites: ["board", "history"],
				passing: "shared title",
				skipped: "skipped nested",
			}),
		exercise: async ({ root, outputDir, config }) => {
			await promisify(execFile)(
				process.execPath,
				["node_modules/vitest/vitest.mjs", "run", "--config", config],
				{ cwd: root },
			);
			return recordingIn(outputDir);
		},
		verify: ({ events, results }, { files, suites, passing, skipped }) => {
			const attempts = events.filter((event) => event.kind === "attempt.start");
			const prefix = (file: string) => [file, ...suites].join(" > ");
			const expectedPassing = files.map(
				(file) => `${prefix(file)} > ${passing}`,
			);
			const expectedSkipped = files.map(
				(file) => `${prefix(file)} > ${skipped}`,
			);

			expect(attempts.map((attempt) => attempt.title).sort()).toEqual(
				expectedPassing.sort(),
			);
			expect(new Set(attempts.map((attempt) => attempt.attemptId)).size).toBe(
				attempts.length,
			);
			expect(new Set(attempts.map((attempt) => attempt.testId)).size).toBe(
				attempts.length,
			);
			for (const attempt of attempts) {
				expect(results).toContainEqual(
					expect.objectContaining({
						testId: attempt.testId,
						title: attempt.title,
						status: "passed",
					}),
				);
			}
			expect(
				results
					.filter((result) => result.status === "skipped")
					.map((result) => result.title)
					.sort(),
			).toEqual(expectedSkipped.sort());
		},
	}),
);

test(
	"retrying a minted test keeps one test ID and distinct attempt IDs",
	mint({
		setup: ({ scope }) => scope,
		exercise: (scope) =>
			recordSuite(scope, "passed", [
				{ title: "draws a trend", behavior: "passes on retry" },
			]),
		verify: async (directory) => {
			const manifest = await readManifest(directory);
			const events = (
				await Promise.all(
					manifest.producerFiles.map((file) =>
						producerEvents(resolve(directory, "events", file)),
					),
				)
			).flat();
			const attempts = events.filter((event) => event.kind === "attempt.start");
			expect(attempts).toHaveLength(2);
			expect(new Set(attempts.map((attempt) => attempt.attemptId)).size).toBe(
				2,
			);
			expect(new Set(attempts.map((attempt) => attempt.testId)).size).toBe(1);
		},
	}),
);

async function prepareReporter(scope: ResourceScope) {
	const outputDir = await temporaryDirectory(scope, "Vitest reporter");
	const context = { outputDir, runId: "run-invoices" };
	return {
		directory: resolve(outputDir, context.runId),
		reporter: new TestmintsReporter(context),
		reportingError: captureReportingErrors(scope),
	};
}

test(
	"only finished Vitest tests appear in the results when another test is still pending",
	mint({
		setup: async ({ scope }) => {
			const run = await prepareReporter(scope);
			await run.reporter.onTestRunStart();
			await run.reporter.onTestCaseResult({
				id: "finished",
				fullName: "opens a report",
				module: { relativeModuleId: "report.test.ts" },
				result: () => ({ state: "passed", errors: undefined }),
			});
			return run;
		},
		exercise: async ({ reporter }) => {
			await reporter.onTestCaseResult({
				id: "pending",
				fullName: "downloads a report",
				module: { relativeModuleId: "report.test.ts" },
				result: () => ({ state: "pending", errors: undefined }),
			});
			await reporter.onTestRunEnd([], [], "passed");
		},
		verify: async (_, { directory, reportingError }) => {
			expect(await runnerResults(directory)).toMatchObject([
				{ testId: "finished", status: "passed" },
			]);
			expect((await readManifest(directory)).status).toBe("complete");
			expect(reportingError).not.toHaveBeenCalled();
		},
	}),
);

test(
	"a failed Vitest run keeps its failed verdict when the reporter cannot save the result",
	mint({
		setup: async ({ scope }) => {
			const { directory, reporter, reportingError } =
				await prepareReporter(scope);
			await reporter.onTestRunStart();
			await mkdir(resolve(directory, "events", "runner.ndjson"), {
				recursive: true,
			});
			return { directory, reporter, reportingError };
		},
		exercise: async ({ reporter }) => {
			await reporter.onTestCaseResult({
				id: "test-1",
				fullName: "downloads a report",
				module: { relativeModuleId: "report.test.ts" },
				result: () => ({
					state: "failed",
					errors: [{ name: "Error", message: "download failed" }],
				}),
			});
			await reporter.onTestRunEnd([], [], "failed");
		},
		verify: async (_, { directory, reportingError }) => {
			const manifest = await readManifest(directory);
			expect(manifest).toMatchObject({
				status: "incomplete",
				verdict: "failed",
			});
			expect(reportingError).toHaveBeenCalledExactlyOnceWith(
				"Testmints reporting could not record a Vitest outcome.",
				expect.any(Error),
			);
		},
	}),
);

test(
	"a reporter that cannot create its manifest finalizes the run as incomplete",
	mint({
		setup: async ({ scope }) => {
			const { directory, reporter, reportingError } =
				await prepareReporter(scope);

			await mkdir(resolve(directory, "manifest.json"), {
				recursive: true,
			});
			return { directory, reporter, reportingError };
		},
		exercise: async ({ reporter, directory }) => {
			await reporter.onTestRunStart();
			await rm(resolve(directory, "manifest.json"), {
				recursive: true,
				force: true,
			});
			await reporter.onTestRunEnd([], [], "passed");
		},
		verify: async (_, { directory, reportingError }) => {
			const manifest = await readManifest(directory);
			expect(manifest).toMatchObject({
				status: "incomplete",
				verdict: "passed",
				producerFiles: [],
				failureFiles: [],
			});
			expect(reportingError).toHaveBeenCalledExactlyOnceWith(
				"Testmints reporting could not start the run manifest.",
				expect.any(Error),
			);
		},
	}),
);

test(
	"Vitest finishes with one diagnostic when the final manifest cannot be written",
	mint({
		setup: async ({ scope }) => {
			const { directory, reporter, reportingError } =
				await prepareReporter(scope);
			await reporter.onTestRunStart();
			const manifestPath = resolve(directory, "manifest.json");
			await rm(manifestPath, { force: true });
			await mkdir(manifestPath);
			return { reporter, reportingError };
		},
		exercise: async ({ reporter }) => {
			await reporter.onTestRunEnd([], [], "passed");
		},
		verify: (_, { reportingError }) => {
			expect(reportingError).toHaveBeenCalledExactlyOnceWith(
				"Testmints reporting could not finalize its artifacts.",
				expect.any(Error),
			);
		},
	}),
);

for (const scenario of [
	{
		name: "a passing Vitest run shows verification and teardown",
		fixture: "test/fixtures/reporting.case.ts",
		title: "downloads a member report",
		outcome: "passed",
		status: "passed",
		verdict: "passed",
		verification: ["verify passed"],
		exitCode: 0,
	},
	{
		name: "a failed verification keeps its assertion message and successful teardown",
		fixture: "test/fixtures/reporting.failed.case.ts",
		title: "the downloaded report belongs to the requested member",
		outcome: "failed",
		status: "FAILED",
		verdict: "failed",
		verification: ["verify failed — expected", "Member: Grace", "Member: Ada"],
		exitCode: 1,
	},
] as const) {
	test(
		scenario.name,
		mint({
			setup: async ({ scope }) => {
				const directory = await recordVitestRun(
					scope,
					scenario.outcome,
					scenario.fixture,
				);
				return {
					directory,
					manifest: await readManifest(directory),
					results: await runnerResults(directory),
				};
			},
			exercise: ({ directory }) => captureInspector(directory),
			verify: ({ attempts, exitCode }, { manifest, results }) => {
				expect(manifest.verdict).toBe(scenario.verdict);
				if (scenario.outcome === "failed")
					expect(results).toMatchObject([
						{
							status: "failed",
							error: {
								name: "AssertionError",
								message: expect.stringContaining(
									"expected 'Member: Grace' to be 'Member: Ada'",
								),
							},
						},
					]);
				expect(attempts).toHaveLength(1);
				const [attempt] = attempts;
				expect(attempt).toContain(
					`${scenario.fixture} > ${scenario.title} — ${scenario.status}`,
				);
				expect(attempt).toContain("setup passed");
				expect(attempt).toContain("exercise passed");
				for (const detail of scenario.verification)
					expect(attempt).toContain(detail);
				expect(attempt).toContain("teardown passed");
				expect(exitCode).toBe(scenario.exitCode);
			},
		}),
	);
}

test(
	"inspect falls back to the test-level hook failure when the manifest has no verdict",
	mint({
		setup: async ({ scope }) => {
			const directory = await recordVitestRun(
				scope,
				"failed",
				"test/fixtures/reporting.hook.case.ts",
			);
			const manifest = await readManifest(directory);
			delete manifest.verdict;
			await writeFile(
				resolve(directory, "manifest.json"),
				JSON.stringify(manifest),
			);
			return directory;
		},
		exercise: captureInspector,
		verify: ({ attempts, tests, exitCode, warnings }) => {
			const [attempt] = attempts;
			const [result] = tests;
			expect(attempt).toContain("— passed");
			expect(attempt).toContain("verify passed");
			expect(attempt).not.toContain("could not close the invoice");
			expect(result).toContain("— failed");
			expect(result).toContain("could not close the invoice");
			expect(warnings).toBe("");
			expect(exitCode).toBe(1);
		},
	}),
);

const memberReportMint = createMint(memberReportCopies, afterAll);

for (const scenario of [
	{
		name: "a truncated runner stream retains the preceding test result",
		stream: "runner",
		change: (text: string) => `${text}{"v":`,
		section: "tests",
		retained: ["— passed"],
		warning: "runner.ndjson:2",
	},
	{
		name: "a missing attempt end leaves the verified attempt incomplete",
		stream: "producer",
		change: (text: string) =>
			text.trimEnd().split("\n").slice(0, -1).join("\n"),
		section: "attempts",
		retained: ["— INCOMPLETE", "verify passed"],
		warning: "artifacts are incomplete",
	},
	{
		name: "an unsupported runner event version warns while producer phases stay readable",
		stream: "runner",
		change: (text: string) => JSON.stringify({ ...JSON.parse(text), v: 2 }),
		section: "attempts",
		retained: [
			"— passed",
			"setup passed",
			"exercise passed",
			"verify passed",
			"teardown passed",
		],
		warning: "Unsupported event version 2",
	},
] as const) {
	test(
		scenario.name,
		memberReportMint({
			setup: async (directory) => {
				const file =
					scenario.stream === "runner"
						? "runner.ndjson"
						: (await readManifest(directory)).producerFiles[0];
				if (!file) throw new Error("Missing producer");
				const path = resolve(directory, "events", file);
				const original = await readFile(path, "utf8");
				await writeFile(path, scenario.change(original));
				return directory;
			},
			exercise: captureInspector,
			verify: (report) => {
				const [section] = report[scenario.section];
				for (const detail of scenario.retained)
					expect(section).toContain(detail);
				expect(report.warnings).toContain(scenario.warning);
				expect(report.exitCode).toBe(1);
			},
		}),
	);
}

async function writeNestedSuite(
	scope: ResourceScope,
	spec: {
		files: string[];
		suites: string[];
		passing: string;
		skipped: string;
	},
) {
	const root = await temporaryDirectory(scope, "nested Vitest suite");
	const outputDir = resolve(root, "runs");
	const config = resolve(root, "vitest.config.ts");
	const pluginPath = JSON.stringify(resolve("src/vitest.ts"));
	await writeFile(resolve(root, "package.json"), '{"type":"module"}\n');
	await symlink(
		resolve("node_modules"),
		resolve(root, "node_modules"),
		"junction",
	);
	await writeFile(
		config,
		`import { defineConfig } from "vitest/config";
import { testmintsVitest } from ${pluginPath};
export default defineConfig({
	test: { include: ["*.case.ts"] },
	plugins: [testmintsVitest({ outputDir: ${JSON.stringify(outputDir)} })],
});
`,
	);
	const body = `test(${JSON.stringify(spec.passing)}, mint({ setup: () => 1, exercise: (n) => n, verify: (n) => expect(n).toBe(1) }));
test.skip(${JSON.stringify(spec.skipped)}, () => {});`;
	const wrapped = spec.suites.reduceRight(
		(inner, name) => `describe(${JSON.stringify(name)}, () => {\n${inner}\n});`,
		body,
	);
	for (const file of spec.files) {
		await writeFile(
			resolve(root, file),
			`import { describe, expect, test } from "vitest";
import { mint } from ${pluginPath};
${wrapped}
`,
		);
	}
	return { root, outputDir, config, ...spec };
}
