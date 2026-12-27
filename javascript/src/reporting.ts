import {
	appendFile,
	mkdir,
	readdir,
	readFile,
	stat,
	writeFile,
} from "node:fs/promises";
import { resolve } from "node:path";
import { threadId } from "node:worker_threads";

import type { EventSink, TestmintEvent } from "./core.js";

export interface ReportingContext {
	readonly outputDir: string;
	readonly runId: string;
}

export interface RunManifest {
	v: 1;
	runId: string;
	status: "running" | "complete" | "incomplete";
	verdict?: "passed" | "failed" | "timedout" | "interrupted";
	producerFiles: string[];
	failureFiles: string[];
}

export interface RunnerResultEvent {
	v: 1;
	kind: "runner.result";
	attemptId?: string;
	runId: string;
	testId: string;
	title: string;
	status: "passed" | "failed" | "skipped";
	timestamp: string;
	error?: { name: string; message: string };
}

const producer = `producer-${process.pid}-${threadId}`;

function runDirectory(context: ReportingContext) {
	return resolve(context.outputDir, context.runId);
}

// Vitest creates a sink per attempt. All sinks writing the same stream share its first failure.
export class ProducerFailures {
	readonly #reported = new Set<string>();

	reset(directory: string) {
		this.#reported.delete(directory);
	}

	async record(directory: string, error: unknown) {
		if (this.#reported.has(directory)) return;
		this.#reported.add(directory);
		console.error("Testmints reporting could not write a phase event.", error);
		const detail = JSON.stringify(runnerError(error));
		const marker = `${producer}.failure.json`;
		// The root copy survives removal of the events directory.
		const copies = await Promise.allSettled([
			writeFile(resolve(directory, "events", marker), detail),
			writeFile(resolve(directory, marker), detail),
		]);
		// Known limit: if neither copy can be saved, the manifest can look complete.
		// Let the next failed event try again.
		if (copies.every((copy) => copy.status === "rejected"))
			this.#reported.delete(directory);
	}
}

const producerFailures = new ProducerFailures();

/** A Node-only, append-only sink; each Vitest worker owns its output file. */
export class NdjsonEventSink implements EventSink {
	readonly #directory: string;
	readonly #file: string;
	#ready: Promise<void> | undefined;

	constructor(context: ReportingContext) {
		this.#directory = runDirectory(context);
		this.#file = resolve(this.#directory, "events", `${producer}.ndjson`);
	}

	async emit(event: TestmintEvent): Promise<void> {
		try {
			this.#ready ??= mkdir(resolve(this.#file, ".."), {
				recursive: true,
			}).then(() => undefined);
			await this.#ready;
			await appendFile(this.#file, `${JSON.stringify(event)}\n`, "utf8");
		} catch (error) {
			this.#ready = undefined;
			await producerFailures.record(this.#directory, error);
			throw error;
		}
	}
}

function writeManifest(directory: string, manifest: RunManifest) {
	return writeFile(
		resolve(directory, "manifest.json"),
		JSON.stringify(manifest),
	);
}

export async function startManifest(context: ReportingContext): Promise<void> {
	const directory = runDirectory(context);
	producerFailures.reset(directory);
	await mkdir(resolve(directory, "events"), { recursive: true });
	await writeManifest(directory, {
		v: 1,
		runId: context.runId,
		status: "running",
		producerFiles: [],
		failureFiles: [],
	});
}

// Known limit: a worker stream deleted before discovery can leave no evidence of its loss.
// Detecting that would require workers to register streams outside the events directory.
async function recordedFiles(directory: string) {
	let unreadable = false;
	const producerFiles: string[] = [];
	const failures = new Set<string>();
	const events = resolve(directory, "events");
	for (const location of [events, directory]) {
		try {
			for (const entry of await readdir(location, { withFileTypes: true })) {
				if (!entry.isFile() || !entry.name.startsWith("producer-")) continue;
				if (entry.name.endsWith(".failure.json")) failures.add(entry.name);
				if (location === events && entry.name.endsWith(".ndjson"))
					producerFiles.push(entry.name);
			}
		} catch {
			unreadable = true;
		}
	}
	return { producerFiles, failureFiles: [...failures], unreadable };
}

export async function completeManifest(
	context: ReportingContext,
	status: "complete" | "incomplete",
	verdict?: RunManifest["verdict"],
): Promise<void> {
	const directory = runDirectory(context);
	const { producerFiles, failureFiles, unreadable } =
		await recordedFiles(directory);
	producerFailures.reset(directory);
	try {
		await writeManifest(directory, {
			v: 1,
			runId: context.runId,
			status: unreadable || failureFiles.length > 0 ? "incomplete" : status,
			...(verdict && { verdict }),
			producerFiles,
			failureFiles,
		});
	} catch (error) {
		console.error(
			"Testmints reporting could not finalize its artifacts.",
			error,
		);
	}
}

export async function readManifest(directory: string): Promise<RunManifest> {
	return JSON.parse(
		await readFile(resolve(directory, "manifest.json"), "utf8"),
	) as RunManifest;
}

function serializedDetail(value: unknown): string {
	try {
		const serialized = JSON.stringify(value);
		if (typeof serialized === "string") return serialized;
	} catch {
		// Fall through to string conversion for circular or unserializable values.
	}
	return String(value);
}

function runnerError(error: unknown): { name: string; message: string } {
	if (error instanceof Error)
		return { name: error.name, message: error.message };
	if (error !== null && typeof error === "object") {
		return {
			name:
				"name" in error && typeof error.name === "string"
					? error.name
					: "Error",
			message:
				"message" in error && typeof error.message === "string"
					? error.message
					: serializedDetail(error),
		};
	}
	return { name: "Error", message: String(error) };
}

type RunnerResult = Omit<
	RunnerResultEvent,
	"v" | "kind" | "runId" | "timestamp" | "error"
> & { error?: unknown };

/** One reporter owns the runner stream and the final verdict for a run. */
export class RunRecording {
	readonly #file: string;
	#writtenBytes = 0;
	#incomplete = false;

	constructor(private readonly context: ReportingContext) {
		this.#file = resolve(runDirectory(context), "events", "runner.ndjson");
	}

	async start() {
		this.#writtenBytes = 0;
		this.#incomplete = false;
		try {
			await startManifest(this.context);
		} catch (error) {
			this.markIncomplete();
			console.error(
				"Testmints reporting could not start the run manifest.",
				error,
			);
		}
	}

	markIncomplete() {
		this.#incomplete = true;
	}

	async append(result: RunnerResult) {
		const event: RunnerResultEvent = {
			v: 1,
			kind: "runner.result",
			runId: this.context.runId,
			testId: result.testId,
			...(result.attemptId && { attemptId: result.attemptId }),
			title: result.title,
			status: result.status,
			timestamp: new Date().toISOString(),
			...(result.error === undefined
				? {}
				: { error: runnerError(result.error) }),
		};
		const line = `${JSON.stringify(event)}\n`;
		await mkdir(resolve(this.#file, ".."), { recursive: true });
		await appendFile(this.#file, line);
		this.#writtenBytes += Buffer.byteLength(line);
	}

	// A later append can recreate a missing stream without restoring earlier results.
	// Known limit: size alone cannot detect replacement with equally long or longer content.
	async #missingResults() {
		if (this.#writtenBytes === 0) return false;
		try {
			const file = await stat(this.#file);
			return !file.isFile() || file.size < this.#writtenBytes;
		} catch {
			return true;
		}
	}

	async finish(verdict: NonNullable<RunManifest["verdict"]>) {
		if (await this.#missingResults()) this.markIncomplete();
		await completeManifest(
			this.context,
			this.#incomplete ? "incomplete" : "complete",
			verdict,
		);
	}
}
