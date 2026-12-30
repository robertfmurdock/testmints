import { threadId } from "node:worker_threads";
import type { TestContext, TestFunction } from "vitest";
import { inject } from "vitest";
import type { Plugin } from "vitest/config";

import {
	type AttemptOnlyMintTemplateOptions,
	bindTemplate,
	type ConfiguredMint,
	executeDefinition,
	type HookedMintTemplateOptions,
	type MintTemplateOptions,
	type RegisterDisposal,
	type SharedTools,
	type SynchronousRegistration,
	type TemplateBinding,
	type TemplateDefinition,
	type TestmintDefinition,
	validateDefinition,
} from "./core.js";
import { NdjsonEventSink, type ReportingContext } from "./reporting.js";
import { TestmintsReporter } from "./vitest-reporter.js";

export interface TestmintsVitestOptions {
	/** Root directory for run artifacts. Defaults to `.testmints`. */
	outputDir?: string;
}

function reportingContext(): ReportingContext | undefined {
	return inject("testmints");
}

function id(): string {
	return crypto.randomUUID();
}

const producerId = `${process.pid}-${threadId}`;
let producerSequence = 0;

async function runValidatedMint<Input, Output>(
	definition: TestmintDefinition<Input, Output>,
	context: TestContext,
): Promise<void> {
	const reporting = reportingContext();
	const task = context.task;
	await executeDefinition(definition, {
		signal: context.signal,
		...(reporting === undefined
			? {}
			: {
					sink: new NdjsonEventSink(reporting),
					eventContext: {
						runId: reporting.runId,
						producerId,
						attemptId: id(),
						testId: task.id,
						title: task.fullName,
					},
					nextEventSequence: () => producerSequence++,
				}),
	});
}

/** Execute a complete Testmint definition from a Vitest test callback. */
export async function runMint<Input, Output>(
	definition: TestmintDefinition<Input, Output>,
	context: TestContext,
): Promise<void> {
	await runValidatedMint(validateDefinition(definition), context);
}

/** Create a Vitest callback from a complete Testmint definition. */
export function mint<Input, Output>(
	definition: TestmintDefinition<Input, Output>,
): TestFunction {
	const validated = validateDefinition(definition);
	return async (context) => runValidatedMint(validated, context);
}

/** Configure a mint with lazy shared preparation, per-attempt hooks, or both. */
export function createMint<
	Shared,
	Context,
	Registration = SynchronousRegistration,
>(
	options: HookedMintTemplateOptions<Shared, Context, [SharedTools]>,
	registerDisposal: RegisterDisposal<Registration>,
): ConfiguredMint<Shared, Context, true, TestFunction>;
export function createMint<Shared, Registration = SynchronousRegistration>(
	options: MintTemplateOptions<Shared, [SharedTools]>,
	registerDisposal: RegisterDisposal<Registration>,
): ConfiguredMint<Shared, Shared, true, TestFunction>;
export function createMint<Shared, Context>(
	options: HookedMintTemplateOptions<Shared, Context>,
): ConfiguredMint<Shared, Context, false, TestFunction>;
export function createMint<Shared>(
	options: MintTemplateOptions<Shared>,
): ConfiguredMint<Shared, Shared, false, TestFunction>;
export function createMint<Context, Registration = SynchronousRegistration>(
	options: AttemptOnlyMintTemplateOptions<Context>,
	registerDisposal: RegisterDisposal<Registration>,
): ConfiguredMint<undefined, Context, true, TestFunction>;
export function createMint<Context>(
	options: AttemptOnlyMintTemplateOptions<Context>,
): ConfiguredMint<undefined, Context, false, TestFunction>;
export function createMint(
	options: unknown,
	registerDisposal?: RegisterDisposal<unknown>,
) {
	return configuredMint(bindTemplate(options, registerDisposal));
}

function configuredMint(
	binding: TemplateBinding,
): ConfiguredMint<unknown, unknown, boolean, TestFunction> {
	function mint<Input, Output>(
		definition: TemplateDefinition<unknown, Input, Output>,
	): TestFunction {
		const validated = binding.bind(definition);
		return async (context) => runValidatedMint(validated, context);
	}

	return Object.assign(mint, {
		dispose: binding.dispose,
		extend: (options: unknown) => configuredMint(binding.extend(options)),
	});
}

/** Enable local Testmints NDJSON artifacts for a Node Vitest project. */
export function testmintsVitest(options: TestmintsVitestOptions = {}): Plugin {
	const outputDir = options.outputDir ?? ".testmints";
	// Known limit: runId is created once per plugin instance, so watch-mode reruns reuse one
	// directory and mix their artifacts. Creating a new runId on each run start would remove this.
	const context: ReportingContext = {
		outputDir,
		runId: `run-${new Date().toISOString().replaceAll(":", "-")}-${id()}`,
	};
	const plugin: Plugin = {
		name: "testmints-vitest",
		config: (config) => {
			const configured = config.test?.reporters;
			return {
				test: {
					provide: { testmints: context },
					// Vitest concatenates this list with the user's configured reporters, so only
					// add the default when the user did not configure their own list.
					reporters: [
						...(configured === undefined ? ["default"] : []),
						new TestmintsReporter(context),
					],
				},
			};
		},
	};
	return plugin;
}
