import { chmod, mkdir, readFile, rm, writeFile } from "node:fs/promises";
import { resolve } from "node:path";
import { threadId } from "node:worker_threads";
import { expect, test } from "vitest";
import type { ResourceScope } from "../src/index.js";
import {
	completeManifest,
	NdjsonEventSink,
	ProducerFailures,
	type ReportingContext,
	RunRecording,
	readManifest,
	startManifest,
} from "../src/reporting.js";
import { mint } from "../src/vitest.js";
import { captureOutcome, failureOf } from "./capture-outcome.js";
import { captureReportingErrors } from "./capture-reporting-errors.js";
import { producerEvents, runnerResults } from "./saved-runs.js";
import { temporaryDirectory } from "./temporary-directory.js";

const stream = `producer-${process.pid}-${threadId}.ndjson`;
const marker = `producer-${process.pid}-${threadId}.failure.json`;

test(
	"a new recording is running and has no verdict",
	mint({
		setup: async ({ scope }) => ({
			outputDir: await temporaryDirectory(scope, "recordings"),
			runId: "invoices",
		}),
		exercise: startManifest,
		verify: async (_, { outputDir, runId }) => {
			const manifest = await readManifest(resolve(outputDir, runId));
			expect(manifest).toMatchObject({
				status: "running",
				producerFiles: [],
				failureFiles: [],
			});
			expect(manifest).not.toHaveProperty("verdict");
		},
	}),
);

test(
	"a run with no events can still finish successfully",
	mint({
		setup: ({ scope }) => startedRun(scope),
		exercise: ({ context }) => completeManifest(context, "complete", "passed"),
		verify: async (_, { directory }) => {
			expect(await readManifest(directory)).toMatchObject({
				status: "complete",
				verdict: "passed",
				producerFiles: [],
				failureFiles: [],
			});
		},
	}),
);

test(
	"a missing events directory makes a passing run's recording incomplete",
	mint({
		setup: async ({ scope }) => {
			const run = await startedRun(scope);
			await rm(run.events, { recursive: true });
			return run;
		},
		exercise: ({ context }) => completeManifest(context, "complete", "passed"),
		verify: async (_, { directory }) => {
			expect(await readManifest(directory)).toMatchObject({
				status: "incomplete",
				verdict: "passed",
				producerFiles: [],
				failureFiles: [],
			});
		},
	}),
);

test(
	"when the run directory cannot be listed, the manifest still includes readable event streams",
	mint({
		setup: async ({ scope }) => {
			const run = await startedRun(scope);
			await writeFile(
				resolve(run.events, stream),
				`${JSON.stringify(attemptStart(run.context, "saved", 0))}\n`,
			);
			await restrictDirectory(scope, run.directory, 0o311);
			return run;
		},
		exercise: ({ context }) => completeManifest(context, "complete", "passed"),
		verify: async (_, { directory }) => {
			expect(await readManifest(directory)).toMatchObject({
				status: "incomplete",
				verdict: "passed",
				producerFiles: [stream],
				failureFiles: [],
			});
		},
	}),
);

test(
	"if the final manifest cannot be written, completion logs the problem and resolves",
	mint({
		setup: async ({ scope }) => {
			const { context, directory } = await startedRun(scope);
			const path = resolve(directory, "manifest.json");
			await rm(path);
			await mkdir(path);
			return { context, reportingError: captureReportingErrors(scope) };
		},
		exercise: ({ context }) => completeManifest(context, "complete", "passed"),
		verify: (_, { reportingError }) => {
			expect(reportingError).toHaveBeenCalledExactlyOnceWith(
				"Testmints reporting could not finalize its artifacts.",
				expect.any(Error),
			);
		},
	}),
);

test(
	"runner results keep error names and messages and stringify values without a message",
	mint({
		setup: ({ scope }) => startedRecording(scope),
		exercise: async ({ recording }) => {
			await recording.append({
				testId: "test-1",
				title: "report.test.ts > validates the invoice",
				status: "failed",
				error: new TypeError("invoice total is missing"),
			});
			await recording.append({
				testId: "test-2",
				title: "report.test.ts > closes the invoice",
				status: "failed",
				error: { code: 42, detail: "invoice missing" },
			});
			await recording.append({
				testId: "test-3",
				title: "report.test.ts > sends the invoice",
				status: "failed",
				error: {
					name: "InvoiceError",
					message: "the invoice was rejected",
					code: 43,
				},
			});
		},
		verify: async (_, { directory }) => {
			const events = await runnerResults(directory);
			expect(events).toMatchObject([
				{
					status: "failed",
					error: { name: "TypeError", message: "invoice total is missing" },
				},
				{
					status: "failed",
					error: {
						name: "Error",
						message: '{"code":42,"detail":"invoice missing"}',
					},
				},
				{
					status: "failed",
					error: {
						name: "InvoiceError",
						message: "the invoice was rejected",
					},
				},
			]);
		},
	}),
);

test(
	"recreating an empty events directory before the first result keeps the recording complete",
	mint({
		setup: async ({ scope }) => {
			const run = await startedRecording(scope);
			await rm(run.events, { recursive: true });
			return run;
		},
		exercise: async ({ recording }) => {
			await recording.append({
				testId: "test-1",
				title: "report.test.ts > downloads the invoice",
				status: "passed",
			});
			await recording.finish("passed");
		},
		verify: async (_, { directory }) => {
			const manifest = await readManifest(directory);
			const results = await runnerResults(directory);
			expect(results).toMatchObject([
				{
					kind: "runner.result",
					testId: "test-1",
					status: "passed",
				},
			]);
			expect(manifest).toMatchObject({
				status: "complete",
				verdict: "passed",
				producerFiles: [],
				failureFiles: [],
			});
		},
	}),
);

test(
	"after losing an earlier result, saving the next one leaves the recording incomplete",
	mint({
		setup: async ({ scope }) => {
			const run = await startedRecording(scope);
			await run.recording.append({
				testId: "opened",
				title: "opens the invoice",
				status: "passed",
			});
			const saved = await runnerResults(run.directory);
			await rm(run.events, { recursive: true });
			return { ...run, saved };
		},
		exercise: async ({ recording }) => {
			await recording.append({
				testId: "downloaded",
				title: "downloads the invoice",
				status: "passed",
			});
			await recording.finish("passed");
		},
		verify: async (_, { directory, saved }) => {
			expect(saved).toMatchObject([{ testId: "opened" }]);
			expect(await runnerResults(directory)).toMatchObject([
				{ testId: "downloaded", status: "passed" },
			]);
			expect(await readManifest(directory)).toMatchObject({
				status: "incomplete",
				verdict: "passed",
			});
		},
	}),
);

test(
	"a marker in the events directory alone makes the recording incomplete",
	mint({
		setup: async ({ scope }) => {
			const run = await startedRun(scope);
			await mkdir(resolve(run.events, stream));
			await restrictDirectory(scope, run.directory, 0o555);
			return { ...run, reportingError: captureReportingErrors(scope) };
		},
		exercise: async ({ context, sink }) => {
			const outcome = await captureOutcome(() =>
				sink.emit(attemptStart(context, "blocked", 0)),
			);
			await completeManifest(context, "complete");
			return outcome;
		},
		verify: async (outcome, { events, directory, reportingError }) => {
			const error = failureOf(outcome);
			if (!(error instanceof Error)) throw new Error("Expected a failed write");
			expect(reportingError).toHaveBeenCalledExactlyOnceWith(
				"Testmints reporting could not write a phase event.",
				error,
			);
			expect(await readMarker(events)).toEqual({
				name: error.name,
				message: error.message,
			});
			const manifest = await readManifest(directory);
			expect(manifest).toMatchObject({
				status: "incomplete",
				producerFiles: [],
				failureFiles: [marker],
			});
			expect(manifest).not.toHaveProperty("verdict");
		},
	}),
);

test(
	"a failed append keeps the earlier event and marks the recording incomplete",
	mint({
		setup: async ({ scope }) => {
			const run = await startedRun(scope);
			await run.sink.emit(attemptStart(run.context, "saved", 0));
			const file = resolve(run.events, stream);
			await chmod(file, 0o444);
			scope.defer("restore stream", () => chmod(file, 0o644));
			await restrictDirectory(scope, run.events, 0o555);
			return { ...run, file, reportingError: captureReportingErrors(scope) };
		},
		exercise: async ({ context, sink }) => {
			const outcome = await captureOutcome(() =>
				sink.emit(attemptStart(context, "blocked", 1)),
			);
			await completeManifest(context, "complete");
			return outcome;
		},
		verify: async (outcome, { directory, file, reportingError }) => {
			expect(failureOf(outcome)).toBeDefined();
			expect(reportingError).toHaveBeenCalledTimes(1);
			expect(await producerEvents(file)).toMatchObject([
				{ attemptId: "saved" },
			]);
			expect(await readManifest(directory)).toMatchObject({
				status: "incomplete",
				producerFiles: [stream],
				failureFiles: [marker],
			});
		},
	}),
);

for (const scenario of [
	{
		name: "a read-only events directory leaves the failure marker at the run root",
		mode: 0o555,
	},
	{
		name: "an inaccessible events directory leaves the failure marker at the run root",
		mode: 0o000,
	},
]) {
	test(
		scenario.name,
		mint({
			setup: async ({ scope }) => {
				const run = await startedRun(scope);
				await restrictDirectory(scope, run.events, scenario.mode);
				return { ...run, reportingError: captureReportingErrors(scope) };
			},
			exercise: ({ sink, context }) =>
				captureOutcome(() => sink.emit(attemptStart(context, "blocked", 0))),
			verify: async (outcome, { directory, reportingError }) => {
				expect(failureOf(outcome)).toBeDefined();
				expect(reportingError).toHaveBeenCalledTimes(1);
				expect(await readMarker(directory)).toMatchObject({
					name: "Error",
					message: expect.stringContaining("EACCES"),
				});
			},
		}),
	);
}

test(
	"two copies of a producer failure count once in the manifest",
	mint({
		setup: async ({ scope }) => {
			const run = await startedRun(scope);
			const detail = JSON.stringify({ name: "Error", message: "write failed" });
			await writeFile(resolve(run.events, marker), detail);
			await writeFile(resolve(run.directory, marker), detail);
			return run;
		},
		exercise: ({ context }) => completeManifest(context, "complete"),
		verify: async (_, { directory }) => {
			expect(await readManifest(directory)).toMatchObject({
				status: "incomplete",
				failureFiles: [marker],
			});
		},
	}),
);

test(
	"the manifest finds the backup marker even when the events directory is inaccessible",
	mint({
		setup: async ({ scope }) => {
			const run = await startedRun(scope);
			await writeFile(
				resolve(run.directory, marker),
				JSON.stringify({ name: "Error", message: "write failed" }),
			);
			await restrictDirectory(scope, run.events, 0o000);
			return run;
		},
		exercise: ({ context }) => completeManifest(context, "complete"),
		verify: async (_, { directory }) => {
			expect(await readManifest(directory)).toMatchObject({
				status: "incomplete",
				producerFiles: [],
				failureFiles: [marker],
			});
		},
	}),
);

test(
	"overlapping runs each log a producer failure once and keep their own marker",
	mint({
		setup: async ({ scope }) => {
			const first = await startedRun(scope);
			const other = runFiles(first.context.outputDir, "other");
			await mkdir(other.events, { recursive: true });
			await restrictDirectory(scope, first.events, 0o555);
			await restrictDirectory(scope, other.events, 0o555);
			return { first, other, reportingError: captureReportingErrors(scope) };
		},
		exercise: async ({ first, other }) => {
			const failedAttempt = (
				context: ReportingContext,
				id: string,
				seq: number,
			) =>
				captureOutcome(() =>
					new NdjsonEventSink({ ...context }).emit(
						attemptStart(context, id, seq),
					),
				);
			const concurrent = await Promise.all([
				failedAttempt(first.context, "initial", 0),
				failedAttempt(first.context, "concurrent", 1),
			]);
			await startManifest(other.context);
			const independent = await failedAttempt(other.context, "independent", 0);
			await completeManifest(other.context, "complete");
			const repeated = await failedAttempt(first.context, "repeated", 2);
			await completeManifest(first.context, "complete");
			return { concurrent, independent, repeated };
		},
		verify: async (
			{ concurrent, independent, repeated },
			{ first, other, reportingError },
		) => {
			for (const outcome of [...concurrent, independent, repeated])
				expect(failureOf(outcome)).toBeDefined();
			expect(reportingError).toHaveBeenCalledTimes(2);
			for (const run of [first, other]) {
				expect(reportingError).toHaveBeenCalledWith(
					"Testmints reporting could not write a phase event.",
					expect.objectContaining({ path: resolve(run.events, stream) }),
				);
				expect(await readManifest(run.directory)).toMatchObject({
					status: "incomplete",
					failureFiles: [marker],
				});
				expect(await readMarker(run.directory)).toMatchObject({
					name: "Error",
					message: expect.stringContaining("EACCES"),
				});
			}
		},
	}),
);

test(
	"restarting the same run logs the first producer failure again",
	mint({
		setup: async ({ scope }) => {
			const run = await startedRun(scope);
			await restrictDirectory(scope, run.events, 0o555);
			return { ...run, reportingError: captureReportingErrors(scope) };
		},
		exercise: async ({ context, sink }) => {
			const first = await captureOutcome(() =>
				sink.emit(attemptStart(context, "first", 0)),
			);
			await startManifest(context);
			const restarted = await captureOutcome(() =>
				new NdjsonEventSink(context).emit(
					attemptStart(context, "restarted", 1),
				),
			);
			await completeManifest(context, "complete");
			return { first, restarted };
		},
		verify: async ({ first, restarted }, { directory, reportingError }) => {
			expect(failureOf(first)).toBeDefined();
			expect(failureOf(restarted)).toBeDefined();
			expect(reportingError).toHaveBeenCalledTimes(2);
			expect((await readManifest(directory)).status).toBe("incomplete");
		},
	}),
);

test(
	"when neither directory could save a failure marker, the next failure tries again",
	mint({
		setup: async ({ scope }) => {
			const root = await temporaryDirectory(scope, "recordings");
			const directory = resolve(root, "missing-run");
			const failures = new ProducerFailures();
			const reportingError = captureReportingErrors(scope);
			await failures.record(directory, new Error("run directory missing"));
			await mkdir(directory);
			return { directory, failures, reportingError };
		},
		exercise: ({ directory, failures }) =>
			failures.record(directory, new Error("stream still blocked")),
		verify: async (_, { directory, reportingError }) => {
			expect(reportingError).toHaveBeenCalledTimes(2);
			expect(await readMarker(directory)).toEqual({
				name: "Error",
				message: "stream still blocked",
			});
		},
	}),
);

test(
	"a producer retries directory creation once the run becomes writable",
	mint({
		setup: async ({ scope }) => {
			const run = await startedRun(scope);
			await rm(run.events, { recursive: true });
			await restrictDirectory(scope, run.directory, 0o555);
			const reportingError = captureReportingErrors(scope);
			const blocked = await captureOutcome(() =>
				run.sink.emit(attemptStart(run.context, "blocked", 0)),
			);
			await chmod(run.directory, 0o755);
			return { ...run, blocked, reportingError };
		},
		exercise: ({ context, sink }) =>
			sink.emit(attemptStart(context, "saved", 1)),
		verify: async (_, { events, blocked, reportingError }) => {
			expect(failureOf(blocked)).toBeDefined();
			expect(reportingError).toHaveBeenCalledTimes(1);
			expect(await producerEvents(resolve(events, stream))).toMatchObject([
				{ kind: "attempt.start", attemptId: "saved" },
			]);
		},
	}),
);

test(
	"a producer recovers after losing its events directory but the recording stays incomplete",
	mint({
		setup: async ({ scope }) => {
			const run = await startedRun(scope);
			await run.sink.emit(attemptStart(run.context, "first", 0));
			await rm(run.events, { recursive: true });
			return { ...run, reportingError: captureReportingErrors(scope) };
		},
		exercise: async ({ context, sink }) => {
			const lost = await captureOutcome(() =>
				sink.emit(attemptStart(context, "lost", 1)),
			);
			await sink.emit(attemptStart(context, "recovered", 2));
			await completeManifest(context, "complete");
			return lost;
		},
		verify: async (lost, { events, directory, reportingError }) => {
			expect(failureOf(lost)).toBeDefined();
			expect(reportingError).toHaveBeenCalledTimes(1);
			expect(await producerEvents(resolve(events, stream))).toMatchObject([
				{ kind: "attempt.start", attemptId: "recovered" },
			]);
			expect(await readManifest(directory)).toMatchObject({
				status: "incomplete",
				producerFiles: [stream],
				failureFiles: [marker],
			});
		},
	}),
);

test(
	"the backup marker survives replacement of the events directory after a failed write",
	mint({
		setup: async ({ scope }) => {
			const run = await startedRun(scope);
			await mkdir(resolve(run.events, stream));
			const reportingError = captureReportingErrors(scope);
			const failed = await captureOutcome(() =>
				run.sink.emit(attemptStart(run.context, "blocked", 0)),
			);
			await rm(run.events, { recursive: true });
			return { ...run, failed, reportingError };
		},
		exercise: async ({ context, sink }) => {
			await sink.emit(attemptStart(context, "saved-after-removal", 1));
			await completeManifest(context, "complete");
		},
		verify: async (_, { events, directory, failed, reportingError }) => {
			expect(failureOf(failed)).toBeDefined();
			expect(reportingError).toHaveBeenCalledTimes(1);
			expect(await producerEvents(resolve(events, stream))).toMatchObject([
				{ kind: "attempt.start", attemptId: "saved-after-removal" },
			]);
			expect(await readManifest(directory)).toMatchObject({
				status: "incomplete",
				producerFiles: [stream],
				failureFiles: [marker],
			});
		},
	}),
);

function runFiles(outputDir: string, runId: string) {
	const context = { outputDir, runId };
	const directory = resolve(outputDir, runId);
	return { context, directory, events: resolve(directory, "events") };
}

async function startedRecording(scope: ResourceScope) {
	const run = runFiles(
		await temporaryDirectory(scope, "recordings"),
		"invoices",
	);
	const recording = new RunRecording(run.context);
	await recording.start();
	return { ...run, recording };
}

async function startedRun(scope: ResourceScope) {
	const run = runFiles(
		await temporaryDirectory(scope, "recordings"),
		"invoices",
	);
	await startManifest(run.context);
	return { ...run, sink: new NdjsonEventSink(run.context) };
}

async function restrictDirectory(
	scope: ResourceScope,
	directory: string,
	mode: number,
) {
	await chmod(directory, mode);
	scope.defer("restore directory permissions", () => chmod(directory, 0o755));
}

async function readMarker(directory: string) {
	return JSON.parse(await readFile(resolve(directory, marker), "utf8"));
}
function attemptStart(
	context: ReportingContext,
	attemptId: string,
	seq: number,
) {
	return {
		v: 1 as const,
		kind: "attempt.start" as const,
		runId: context.runId,
		producerId: "test-producer",
		attemptId,
		testId: `test-${attemptId}`,
		title: "downloads the invoice",
		seq,
		timestamp: new Date().toISOString(),
	};
}
