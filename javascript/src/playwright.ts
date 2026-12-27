import { appendFile, mkdir, readFile } from "node:fs/promises";
import { basename, dirname, resolve } from "node:path";
import { test as playwrightTest } from "@playwright/test";
import type {
	FullResult,
	Reporter,
	TestCase,
	TestResult,
} from "@playwright/test/reporter";

import {
	type AttemptOnlyMintTemplateOptions,
	bindTemplate,
	type ConfiguredMint,
	type EventSink,
	executeDefinition,
	type HookedMintTemplateOptions,
	type MintTemplateOptions,
	type RegisterDisposal,
	type SharedTools,
	type SynchronousRegistration,
	type TemplateBinding,
	type TemplateDefinition,
	type TestmintDefinition,
	type ValidatedDefinition,
	validateDefinition,
} from "./core.js";
import {
	NdjsonEventSink,
	type ReportingContext,
	RunRecording,
} from "./reporting.js";

const attachmentName = "testmints-events.ndjson";
let producerSequence = 0;

class PlaywrightEventSink implements EventSink {
	#ready: Promise<void> | undefined;

	// Worker teardown happens after Playwright copies the last test attachment.
	readonly #run = process.env.TESTMINTS_PLAYWRIGHT_RUN;
	readonly #shared =
		this.#run &&
		new NdjsonEventSink({
			outputDir: dirname(this.#run),
			runId: basename(this.#run),
		});

	constructor(readonly file: string) {}

	async emit(event: Parameters<EventSink["emit"]>[0]): Promise<void> {
		if (
			this.#shared &&
			this.#run &&
			(event.kind === "resource.start" || event.kind === "resource.end") &&
			event.preparationId !== undefined
		) {
			return this.#shared.emit({ ...event, runId: basename(this.#run) });
		}
		this.#ready ??= mkdir(dirname(this.file), { recursive: true }).then(
			() => undefined,
		);
		await this.#ready;
		await appendFile(this.file, `${JSON.stringify(event)}\n`, "utf8");
	}
}

async function executePlaywrightMint<Input, Output>(
	definition: ValidatedDefinition<Input, Output>,
): Promise<void> {
	const testInfo = playwrightTest.info();
	const sink = new PlaywrightEventSink(testInfo.outputPath(attachmentName));
	try {
		await executeDefinition(definition, {
			sink,
			eventContext: {
				runId: "playwright",
				producerId: `playwright-${testInfo.workerIndex}`,
				attemptId: `${testInfo.testId}-${testInfo.retry}`,
				testId: testInfo.testId,
				title: testInfo.titlePath.join(" > "),
			},
			nextEventSequence: () => producerSequence++,
			executePhase: (phase, callback) =>
				playwrightTest.step(phase, async () => await callback()),
		});
	} finally {
		try {
			await testInfo.attach(attachmentName, {
				contentType: "application/x-ndjson",
				path: sink.file,
			});
		} catch (error) {
			console.error(
				"Testmints reporting could not attach Playwright phase events.",
				error,
			);
		}
	}
}

/** Execute a complete Testmint definition in the active Playwright test. */
export async function mint<Input, Output>(
	definition: TestmintDefinition<Input, Output>,
): Promise<void> {
	return executePlaywrightMint(validateDefinition(definition));
}

/** Configure a mint with lazy shared preparation, per-attempt hooks, or both. */
export function createMint<
	Shared,
	Context,
	Registration = SynchronousRegistration,
>(
	options: HookedMintTemplateOptions<Shared, Context, [SharedTools]>,
	registerDisposal: RegisterDisposal<Registration>,
): ConfiguredMint<Shared, Context, true, Promise<void>>;
export function createMint<Shared, Registration = SynchronousRegistration>(
	options: MintTemplateOptions<Shared, [SharedTools]>,
	registerDisposal: RegisterDisposal<Registration>,
): ConfiguredMint<Shared, Shared, true, Promise<void>>;
export function createMint<Shared, Context>(
	options: HookedMintTemplateOptions<Shared, Context>,
): ConfiguredMint<Shared, Context, false, Promise<void>>;
export function createMint<Shared>(
	options: MintTemplateOptions<Shared>,
): ConfiguredMint<Shared, Shared, false, Promise<void>>;
export function createMint<Context, Registration = SynchronousRegistration>(
	options: AttemptOnlyMintTemplateOptions<Context>,
	registerDisposal: RegisterDisposal<Registration>,
): ConfiguredMint<undefined, Context, true, Promise<void>>;
export function createMint<Context>(
	options: AttemptOnlyMintTemplateOptions<Context>,
): ConfiguredMint<undefined, Context, false, Promise<void>>;
export function createMint(
	options: unknown,
	registerDisposal?: RegisterDisposal<unknown>,
) {
	return configuredMint(bindTemplate(options, registerDisposal));
}

function configuredMint(
	binding: TemplateBinding,
): ConfiguredMint<unknown, unknown, boolean, Promise<void>> {
	async function mint<Input, Output>(
		definition: TemplateDefinition<unknown, Input, Output>,
	): Promise<void> {
		return executePlaywrightMint(binding.bind(definition));
	}

	return Object.assign(mint, {
		dispose: binding.dispose,
		extend: (options: unknown) => configuredMint(binding.extend(options)),
	});
}

export interface TestmintsPlaywrightOptions {
	/** Root directory for run artifacts. Defaults to `.testmints`. */
	outputDir?: string;
}

function id(): string {
	return crypto.randomUUID();
}

function title(testCase: TestCase): string {
	return testCase.titlePath().join(" > ");
}

function attachment(result: TestResult) {
	return result.attachments.find(
		(candidate) => candidate.name === attachmentName,
	);
}

/** Aggregate attached phase streams into local Testmints artifacts. */
export class TestmintsPlaywrightReporter implements Reporter {
	readonly #recording: RunRecording;
	#pendingResults = Promise.resolve();
	readonly #context: ReportingContext;
	readonly #sink: NdjsonEventSink;

	constructor(options: TestmintsPlaywrightOptions = {}) {
		this.#context = {
			outputDir: options.outputDir ?? ".testmints",
			runId: `run-${new Date().toISOString().replaceAll(":", "-")}-${id()}`,
		};
		this.#recording = new RunRecording(this.#context);
		this.#sink = new NdjsonEventSink(this.#context);
	}

	readonly #previousRun = process.env.TESTMINTS_PLAYWRIGHT_RUN;

	onBegin() {
		process.env.TESTMINTS_PLAYWRIGHT_RUN = resolve(
			this.#context.outputDir,
			this.#context.runId,
		);
		return this.#recording.start();
	}

	onTestEnd(testCase: TestCase, result: TestResult): Promise<void> {
		// Playwright can deliver another result before the previous write finishes.
		this.#pendingResults = this.#pendingResults.then(() =>
			this.recordResult(testCase, result),
		);
		return this.#pendingResults;
	}

	private async recordResult(
		testCase: TestCase,
		result: TestResult,
	): Promise<void> {
		if (result.status === "timedOut" || result.status === "interrupted") {
			this.#recording.markIncomplete();
		}
		try {
			const attemptId = `${testCase.id}-${result.retry}`;
			const eventAttachment = attachment(result);
			if (eventAttachment?.path !== undefined) {
				const events = (await readFile(eventAttachment.path, "utf8"))
					.trim()
					.split("\n")
					.filter(Boolean)
					.map((line) => JSON.parse(line) as Record<string, unknown>);
				for (const event of events) {
					await this.#sink.emit({
						...event,
						runId: this.#context.runId,
						producerId: `playwright-${result.workerIndex}`,
						attemptId,
						testId: testCase.id,
						title: title(testCase),
					} as Parameters<EventSink["emit"]>[0]);
				}
			}
			await this.#recording.append({
				attemptId,
				testId: testCase.id,
				title: title(testCase),
				status:
					result.status === "passed"
						? "passed"
						: result.status === "skipped"
							? "skipped"
							: "failed",
				...(result.error === undefined ? {} : { error: result.error }),
			});
		} catch (error) {
			this.#recording.markIncomplete();
			console.error(
				"Testmints reporting could not record a Playwright outcome.",
				error,
			);
		}
	}

	async onEnd(result: FullResult): Promise<void> {
		if (this.#previousRun === undefined)
			delete process.env.TESTMINTS_PLAYWRIGHT_RUN;
		else process.env.TESTMINTS_PLAYWRIGHT_RUN = this.#previousRun;
		await this.#pendingResults;
		await this.#recording.finish(result.status);
	}
}

/** Create a Playwright reporter that writes local Testmints artifacts. */
export function testmintsPlaywright(
	options: TestmintsPlaywrightOptions = {},
): TestmintsPlaywrightReporter {
	return new TestmintsPlaywrightReporter(options);
}
