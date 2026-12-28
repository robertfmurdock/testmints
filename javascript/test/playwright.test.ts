import { execFile } from "node:child_process";
import { readFile } from "node:fs/promises";
import { resolve } from "node:path";
import { promisify, stripVTControlCharacters } from "node:util";
import type {
	JSONReport,
	JSONReportSpec,
	JSONReportSuite,
} from "@playwright/test/reporter";
import { assert, expect, test, vi } from "vitest";
import { readRun, type SavedRun } from "../src/node.js";
import { readManifest } from "../src/reporting.js";
import { mint } from "../src/vitest.js";
import { captureInspector } from "./capture-inspector.js";
import { captureOutcome, failureOf } from "./capture-outcome.js";
import type { MarkupTest } from "./playwright.markup.spec.js";
import {
	onlyRun,
	playwrightRetry,
	recordingIn,
	runnerResults,
} from "./saved-runs.js";
import { expectFreshPreparation, expectReuse } from "./shared-preparation.js";
import { temporaryDirectory } from "./temporary-directory.js";

// Each example starts a separate Playwright runner and its workers.
vi.setConfig({ testTimeout: 15_000 });

const run = promisify(execFile);

function runPlaywright(directory: string, config: string, ...args: string[]) {
	return launchPlaywright(directory, config, args, {});
}

function runSharedMarkupSuite(directory: string, pages: MarkupTest[]) {
	return launchPlaywright(
		directory,
		primarySuite,
		["playwright.markup.spec.ts"],
		{ MARKUP_TESTS: JSON.stringify(pages) },
	);
}

function launchPlaywright(
	directory: string,
	config: string,
	args: string[],
	env: Record<string, string>,
) {
	return run(
		process.execPath,
		[
			"node_modules/@playwright/test/cli.js",
			"test",
			"-c",
			config,
			"--output",
			resolve(directory, "results"),
			...args,
		],
		{ env: { ...process.env, ...env, TESTMINTS_PLAYWRIGHT_OUTPUT: directory } },
	);
}

const primarySuite = "test/playwright.config.ts";

async function nativeReport(directory: string): Promise<JSONReport> {
	return JSON.parse(await readFile(resolve(directory, "native.json"), "utf8"));
}

test(
	"Playwright shows the four recorded download phases as native steps",
	mint({
		setup: async ({ scope }) => ({
			directory: await temporaryDirectory(scope, "download steps"),
			title: "a downloaded member report",
		}),
		exercise: ({ directory }) => runPlaywright(directory, primarySuite),
		verify: async (_, { directory, title }) => {
			const download = nativeScenario(await nativeReport(directory), title);
			const steps = download.tests[0]?.results[0]?.steps?.map(
				(step) => step.title,
			);
			expect(steps).toEqual(["setup", "exercise", "verify", "teardown"]);

			const { events } = await recordingIn(directory);
			const phases = events
				.filter((event) => event.testId === download.id)
				.filter((event) => event.kind === "phase.start");
			expect(phases.map((event) => event.phase)).toEqual(steps);
		},
	}),
);

test(
	"a replacement Playwright worker prepares fresh markup on retry and shares it with the next test",
	mint({
		setup: async ({ scope }) => ({
			directory: await temporaryDirectory(scope, "shared markup"),
			pages: [
				{ title: "Home", setup: "passes" },
				{ title: "Profile", setup: "fails once" },
				{ title: "Settings", setup: "passes" },
			] satisfies MarkupTest[],
		}),
		exercise: ({ directory, pages }) => runSharedMarkupSuite(directory, pages),
		verify: async (_, { directory }) => {
			const report = await nativeReport(directory);
			const run = await readRun(await onlyRun(directory));
			const attempt = (title: string, retry = 0) =>
				recordedAttempt(run, nativeScenario(report, title), retry);
			expect(run.incomplete).toBe(false);
			expect(run.attempts).toHaveLength(4);
			expect(run.preparations).toHaveLength(2);

			const original = expectFreshPreparation(run, attempt("Home"));
			const first = attempt("Profile");
			const setup = first.nativeSteps?.find((step) => step.title === "setup");
			expect(setup?.error?.message).toEqual(
				expect.stringContaining("Page unavailable"),
			);
			expect(first.status).toBe("failed");
			expectReuse(first, original);

			const retry = attempt("Profile", 1);
			expect(retry.status).toBe("passed");
			const replacement = expectFreshPreparation(run, retry);
			expect(replacement.producerId).not.toBe(original.producerId);
			expect(replacement.preparationId).not.toBe(original.preparationId);
			expectReuse(attempt("Settings"), replacement);
		},
	}),
);

function recordedAttempt(run: SavedRun, scenario: JSONReportSpec, retry = 0) {
	const result = scenario.tests[0]?.results[retry];
	assert.isDefined(result, scenario.title);
	const attempt = run.attempts.find(
		(a) => a.attemptId === `${scenario.id}-${retry}`,
	);
	assert.isDefined(attempt, scenario.title);
	expect(attempt.testId).toBe(scenario.id);
	expect(attempt.producerId).toBe(`playwright-${result.workerIndex}`);
	expect(
		attempt.events.filter((event) => event.kind === "attempt.start"),
	).toHaveLength(1);
	return { ...attempt, nativeSteps: result.steps };
}

function nativeScenario(report: JSONReport, title: string) {
	function specs(suite: JSONReportSuite): JSONReportSpec[] {
		return [...suite.specs, ...(suite.suites ?? []).flatMap(specs)];
	}
	const scenario = report.suites
		.flatMap(specs)
		.find((spec) => spec.title.startsWith(title));
	assert.isDefined(scenario, `Missing Playwright scenario: ${title}`);
	return scenario;
}

test(
	"a Playwright retry starts a new worker sequence that continues into the next test",
	mint({
		setup: async ({ scope }) => ({
			directory: await temporaryDirectory(scope, "worker events"),
			pages: [
				{ title: "Home", setup: "passes" },
				{ title: "Profile", setup: "fails once" },
				{ title: "Settings", setup: "passes" },
			] satisfies MarkupTest[],
		}),
		exercise: ({ directory, pages }) => runSharedMarkupSuite(directory, pages),
		verify: async (_, { directory }) => {
			const { manifest, events } = await recordingIn(directory);
			expect(manifest.status).toBe("complete");
			const workers = new Set(events.map((event) => event.producerId));
			expect(workers.size).toBe(2);
			for (const producer of workers) {
				const stream = events.filter((event) => event.producerId === producer);
				const tests = new Set(stream.map((event) => event.testId));
				expect(tests.size).toBe(2);
				const sequence = stream.map((event) => event.seq);
				expect(sequence, producer).toEqual(stream.map((_, index) => index));
			}
		},
	}),
);

test(
	"Playwright shows the assertion failure on the verify step and still completes teardown",
	mint({
		setup: ({ scope }) =>
			temporaryDirectory(scope, "failed Playwright recording"),
		exercise: (directory) =>
			captureOutcome(() =>
				runPlaywright(
					directory,
					"test/playwright.failed.config.ts",
					"--grep",
					"records failed verification",
				),
			),
		verify: async (outcome, directory) => {
			expect(failureOf(outcome)).toMatchObject({ code: 1 });
			const greeting = nativeScenario(
				await nativeReport(directory),
				"records failed verification",
			);
			const steps = greeting.tests[0]?.results[0]?.steps;
			const verification = steps?.find((step) => step.title === "verify");
			assert.isDefined(
				verification?.error?.message,
				"verify step assertion failure",
			);
			const diff = stripVTControlCharacters(verification.error.message);
			expect(diff).toContain("Hello, Grace");
			expect(diff).toContain("Hello, Ada");
			const { manifest, events, results } = await recordingIn(directory);
			expect(manifest.status).toBe("complete");
			expect(results).toMatchObject([{ status: "failed" }]);
			expect(
				events.filter((event) => event.kind === "phase.end"),
			).toMatchObject([
				{ phase: "setup", status: "passed" },
				{ phase: "exercise", status: "passed" },
				{ phase: "verify", status: "failed" },
				{ phase: "teardown", status: "passed" },
			]);
		},
	}),
);

async function profileResults(directory: string) {
	const report = await nativeReport(directory);
	const { events } = await recordingIn(directory);

	return (title: string) => {
		const scenario = nativeScenario(report, title);
		const result = scenario.tests[0]?.results[0];
		assert.isDefined(result, title);
		const recorded = events.filter((event) => event.testId === scenario.id);
		const phases = recorded.filter((event) => event.kind === "phase.end");
		const release = recorded
			.filter((event) => event.kind === "resource.end")
			.find((event) => event.operation === "release");
		return {
			runner: result.status,
			sessionCloses: result.stdout.filter(
				(line) =>
					"text" in line && line.text.trim() === "profile session closed",
			).length,
			diagnostics: result.errors.map((error) =>
				stripVTControlCharacters(error.message),
			),
			verify: phases.find((event) => event.phase === "verify"),
			teardown: phases.find((event) => event.phase === "teardown")?.status,
			release: release?.status,
		};
	};
}

test(
	"Playwright keeps every profile diff and cleanup error while verifySoftly counts new soft failures",
	mint({
		setup: ({ scope }) => temporaryDirectory(scope, "profile saves"),
		exercise: (directory) =>
			captureOutcome(() =>
				runPlaywright(
					directory,
					"test/playwright.failed.config.ts",
					"playwright.profile.spec.ts",
					"--fully-parallel",
					"--workers=2",
				),
			),
		verify: async (outcome, directory) => {
			expect(failureOf(outcome)).toMatchObject({ code: 1 });
			const profile = await profileResults(directory);
			const name = expect.stringMatching(/Expected: "Ada"\s+Received: "Grace"/);
			const locale = expect.stringMatching(
				/Expected: "en-GB"\s+Received: "fr-FR"/,
			);
			const connections = [
				expect.stringMatching(/Expected: "online"\s+Received: "offline"/),
				expect.stringMatching(
					/Expected: "connected"\s+Received: "disconnected"/,
				),
			];
			const passed = { status: "passed" };
			const failed = (message: string) => ({
				status: "failed",
				error: { message },
			});

			expect(profile("both saved fields match")).toMatchObject({
				runner: "passed",
				verify: passed,
				diagnostics: [],
			});
			expect(
				profile("both stale fields fail verify and the session closes once"),
			).toMatchObject({
				runner: "failed",
				verify: failed("Playwright errors during verify: 2"),
				diagnostics: expect.arrayContaining([name, locale]),
				release: "passed",
				sessionCloses: 1,
			});

			expect(
				profile(
					"earlier failures fail Playwright while a correct save passes verify",
				),
			).toMatchObject({
				runner: "failed",
				verify: passed,
				diagnostics: expect.arrayContaining(connections),
			});
			expect(
				profile("only the stale locale counts after two earlier failures"),
			).toMatchObject({
				runner: "failed",
				verify: failed("Playwright errors during verify: 1"),
				diagnostics: expect.arrayContaining([...connections, locale]),
			});

			expect(
				profile("a missing locale throws without hiding the stale name"),
			).toMatchObject({
				runner: "failed",
				verify: failed("missing locale"),
				diagnostics: expect.arrayContaining([
					name,
					expect.stringMatching(/^TypeError: missing locale/),
				]),
			});
			expect(
				profile("a rejected locale request leaves the stale name visible"),
			).toMatchObject({
				runner: "failed",
				verify: failed("locale request rejected"),
				diagnostics: expect.arrayContaining([
					name,
					expect.stringMatching(/^TypeError: locale request rejected/),
				]),
			});

			expect(
				profile("both stale fields remain visible when reset and close fail"),
			).toMatchObject({
				runner: "failed",
				verify: failed("Playwright errors during verify: 2"),
				diagnostics: expect.arrayContaining([
					name,
					locale,
					expect.stringMatching(/^Error: profile reset failed/),
					expect.stringMatching(/^Error: session close failed/),
				]),
				teardown: "failed",
				release: "failed",
			});
		},
	}),
);

test(
	"Playwright saves one directory release at worker shutdown after two tests share it",
	mint({
		setup: ({ scope }) => temporaryDirectory(scope, "worker recordings"),
		exercise: (directory) =>
			runPlaywright(directory, "test/playwright.worker.config.ts"),
		verify: async ({ stdout }, directory) => {
			const run = await readRun(await onlyRun(directory));
			expect(run.incomplete).toBe(false);
			expect(run.attempts).toHaveLength(2);
			const [first, second] = run.attempts;
			assert(first && second);
			const directorySetup = expectFreshPreparation(run, first);
			expectReuse(second, directorySetup);
			expect(run.preparations).toHaveLength(1);
			expect(directorySetup.resources).toMatchObject([
				{
					label: "profile directory",
					acquisition: { status: "passed" },
					release: { status: "passed" },
				},
			]);
			const release = directorySetup.resources[0]?.releaseSeq;
			const end = second.events.at(-1);
			assert(end?.kind === "attempt.end" && release !== undefined);
			expect(release).toBeGreaterThan(end.seq);
			const events = Array.from(
				stdout.matchAll(/profile directory: (open|read|close)/g),
				([, event]) => event,
			);
			expect(events).toEqual(["open", "read", "read", "close"]);
		},
	}),
);

test(
	"a Playwright worker fixture surfaces shared disposal failure at shutdown",
	mint({
		setup: ({ scope }) => temporaryDirectory(scope, "worker recordings"),
		exercise: (directory) =>
			captureOutcome(() =>
				runPlaywright(
					directory,
					"test/playwright.failed.config.ts",
					"--grep",
					"reports a shared resource failure",
					"--reporter=line",
				),
			),
		verify: (outcome) =>
			expect(failureOf(outcome)).toMatchObject({
				code: 1,
				stdout: expect.stringContaining(
					"worker could not close the profile service",
				),
			}),
	}),
);

async function runHangingExercise(
	directory: string,
	scenario: "timeout" | "interruption",
) {
	const lifecycle = resolve(directory, "lifecycle.txt");
	const code = await new Promise<number | string | null>((done) => {
		const child = execFile(
			process.execPath,
			[
				"node_modules/@playwright/test/cli.js",
				"test",
				"-c",
				"test/playwright.stopped.config.ts",
				"--output",
				resolve(directory, "results"),
				"--grep",
				`runner ${scenario}`,
			],
			{
				env: {
					...process.env,
					TESTMINTS_LIFECYCLE_FILE: lifecycle,
					TESTMINTS_STOPPED_OUTPUT: resolve(directory, "runs"),
				},
				timeout: 45_000,
			},
			(error) => done(error?.code ?? 0),
		);
		let output = "";
		child.stdout?.on("data", (chunk: string) => {
			output += chunk;
			if (
				scenario === "interruption" &&
				output.includes("TESTMINTS_HANGING_EXERCISE")
			) {
				output = "";
				child.kill("SIGINT");
			}
		});
	});
	const runDirectory = await onlyRun(resolve(directory, "runs"));
	return { code, runDirectory, lifecycle };
}

for (const { scenario, exitCode, failure } of [
	{
		scenario: "timeout",
		exitCode: 1,
		failure: {
			status: "failed",
			error: {
				message: expect.stringContaining("Test timeout of 500ms exceeded"),
			},
		},
	},
	{ scenario: "interruption", exitCode: 130, failure: { status: "failed" } },
] as const) {
	test(
		`a Playwright ${scenario} stops the worker before cleanup and records a failure`,
		mint({
			setup: ({ scope }) => temporaryDirectory(scope, "stopped run artifacts"),
			exercise: (directory) => runHangingExercise(directory, scenario),
			verify: async ({ code, runDirectory, lifecycle }) => {
				expect(code).toBe(exitCode);
				expect(await readFile(lifecycle, "utf8")).toBe("acquired\nexercise\n");
				const manifest = await readManifest(runDirectory);
				expect(manifest.status).toBe("incomplete");
				expect(await runnerResults(runDirectory)).toMatchObject([failure]);
			},
		}),
		60_000,
	);
	test(
		`inspect reports a Playwright ${scenario} even without a phase recording`,
		mint({
			setup: async ({ scope }) => {
				const directory = await temporaryDirectory(
					scope,
					"stopped run artifacts",
				);
				return runHangingExercise(directory, scenario);
			},
			exercise: ({ runDirectory }) => captureInspector(runDirectory),
			verify: (result) => {
				expect(result.exitCode).toBe(1);
				expect(result.lines).toContain(`runner ${scenario} — FAILED`);
				expect(result.warnings).toContain("artifacts are incomplete");
			},
		}),
		60_000,
	);
}

test(
	"inspect shows the hook error and exits successfully after recovery",
	mint({
		setup: ({ scope }) => playwrightRetry(scope, "invoice cleanup"),
		exercise: captureInspector,
		verify: ({ attempts, lines, exitCode }) => {
			expect(attempts).toHaveLength(2);
			const failure = attempts.find((section) => section.includes("— FAILED"));
			expect(failure).toContain("verify passed");
			expect(failure).toContain("invoice cleanup failed");
			const retry = attempts.find((section) => section.includes("— passed"));
			expect(retry).toContain("runner passed");
			expect(retry).not.toContain("invoice cleanup failed");
			expect(lines).toContain("Runner verdict: passed");
			expect(exitCode).toBe(0);
		},
	}),
);
