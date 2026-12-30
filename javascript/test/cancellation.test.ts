import { expect, test } from "vitest";
import {
	type ExecuteOptions,
	executeDefinition,
	type TestmintDefinition,
	type TestmintEvent,
	validateDefinition,
} from "../src/index.js";
import { mint } from "../src/vitest.js";
import { captureOutcome, failureOf } from "./capture-outcome.js";

function runAttempt<Input, Output>(
	options: ExecuteOptions,
	definition: TestmintDefinition<Input, Output>,
) {
	const scenario = validateDefinition(definition);
	return captureOutcome(() => executeDefinition(scenario, options));
}

function expectFailuresInOrder(error: unknown, first: Error, second: Error) {
	if (!(error instanceof AggregateError)) throw error;
	expect(error.errors).toHaveLength(2);
	expect(error.errors[0]).toBe(first);
	expect(error.errors[1]).toBe(second);
}

test(
	"cancellation before setup starts cleanup without opening or closing a map",
	mint({
		setup: () => ({ signal: AbortSignal.abort(null), calls: [] as string[] }),
		exercise: ({ signal, calls }) =>
			runAttempt(
				{
					signal,
					cancellation: "respect-runner",
					sink: {
						emit(event) {
							if (event.kind === "phase.start")
								calls.push(`reported start of ${event.phase}`);
						},
					},
				},
				{
					setup: () => calls.push("open"),
					exercise: () => calls.push("export"),
					verify: () => calls.push("verify"),
					teardown: () => calls.push("close"),
				},
			),
		verify: (outcome, { calls }) => {
			expect(calls).toEqual(["reported start of teardown"]);
			expect(failureOf(outcome)).toBeNull();
		},
	}),
);

test(
	"when the runner cancels during setup the page finishes opening and closes without exporting",
	mint({
		setup: () => ({
			runner: new AbortController(),
			cancelled: new Error("export timed out"),
			calls: [] as string[],
		}),
		exercise: ({ runner, cancelled, calls }) =>
			runAttempt(
				{ signal: runner.signal, cancellation: "respect-runner" },
				{
					setup: ({ scope }) =>
						scope.using(
							"map page",
							async () => {
								runner.abort(cancelled);
								await Promise.resolve();
								calls.push("opened");
								return "Misty Isle";
							},
							(page, { signal }) => {
								signal.throwIfAborted();
								calls.push(`close ${page}`);
							},
						),
					exercise: () => calls.push("export"),
					verify: () => calls.push("verify"),
					teardown: (page, { signal }) => {
						signal.throwIfAborted();
						calls.push(`save diagnostics for ${page}`);
					},
				},
			),
		verify: (outcome, { calls, cancelled }) => {
			expect(calls).toEqual([
				"opened",
				"save diagnostics for Misty Isle",
				"close Misty Isle",
			]);
			expect(failureOf(outcome)).toBe(cancelled);
		},
	}),
);

for (const { title, cancel, options, verdict } of [
	{
		title:
			"cancelling the save leaves the attempt free to verify the recovered draft",
		cancel: "application",
		options: { cancellation: "respect-runner" },
		verdict: "passed",
	},
	{
		title:
			"cancelling the attempt skips verification even if the save recovered a draft",
		cancel: "runner",
		options: { cancellation: "respect-runner" },
		verdict: "cancelled",
	},
	{
		title:
			"without the opt-in a suite can still verify a draft recovered from runner cancellation",
		cancel: "runner",
		options: {},
		verdict: "passed",
	},
] as const) {
	test(
		title,
		mint({
			setup: () => {
				const runner = new AbortController();
				const save = cancel === "runner" ? runner : new AbortController();
				return { runner, save, verified: [] as string[] };
			},
			exercise: ({ runner, save, verified }) =>
				runAttempt(
					{ signal: runner.signal, ...options },
					{
						setup: () => "Misty Isle",
						exercise: (name, { signal }) => {
							save.abort();
							expect(signal.aborted).toBe(cancel === "runner");
							return save.signal.aborted ? `draft: ${name}` : "published";
						},
						verify: (result) => verified.push(result),
					},
				),
			verify: (outcome, { verified, runner }) => {
				if (verdict === "cancelled") {
					expect(failureOf(outcome)).toBe(runner.signal.reason);
					expect(verified).toEqual([]);
				} else {
					expect(outcome.ok).toBe(true);
					expect(verified).toEqual(["draft: Misty Isle"]);
				}
			},
		}),
	);
}

test(
	"checking the signal after loading a map stops export and retains the page close failure",
	mint({
		setup: () => {
			const controller = new AbortController();
			const cancelled = new Error("map maker cancelled export");
			const calls: string[] = [];
			const closeFailed = new Error("browser disconnected");
			const page = {
				async loadMap() {
					await Promise.resolve();
					controller.abort(cancelled);
					calls.push("map loaded");
				},
				exportXml: () => calls.push("export"),
				close(signal: AbortSignal) {
					signal.throwIfAborted();
					calls.push("close");
					throw closeFailed;
				},
			};
			return { page, signal: controller.signal, calls, cancelled, closeFailed };
		},
		exercise: ({ signal, page, calls }) =>
			runAttempt(
				{ signal },
				{
					setup: ({ scope }) =>
						scope.using(
							"map page",
							() => page,
							(page, tools) => page.close(tools.signal),
						),
					exercise: async (page, { signal }) => {
						await page.loadMap();
						signal.throwIfAborted();
						page.exportXml();
					},
					verify: () => calls.push("verify"),
				},
			),
		verify: (outcome, { calls, cancelled, closeFailed }) => {
			expect(calls).toEqual(["map loaded", "close"]);
			expectFailuresInOrder(failureOf(outcome), cancelled, closeFailed);
		},
	}),
);

for (const { interruption, steps } of [
	{ interruption: "reporting", steps: [] },
	{ interruption: "the runner step", steps: ["enter step"] },
]) {
	test(
		`cancellation during ${interruption} skips an export that has not started`,
		mint({
			setup: () => {
				const runner = new AbortController();
				const calls: string[] = [];
				async function cancelDuring(stage: "reporting" | "the runner step") {
					if (interruption !== stage) return;
					await Promise.resolve();
					runner.abort();
				}
				const options: ExecuteOptions = {
					signal: runner.signal,
					cancellation: "respect-runner",
					sink: {
						async emit(event) {
							if (event.kind === "phase.start" && event.phase === "exercise")
								await cancelDuring("reporting");
							if (event.kind === "phase.end" && event.status === "skipped")
								calls.push(`${event.phase} skipped: ${event.reason}`);
						},
					},
					executePhase: async (phase, action) => {
						if (phase === "exercise") {
							calls.push("enter step");
							await cancelDuring("the runner step");
						}
						return action();
					},
				};
				return { runner, calls, options };
			},
			exercise: ({ calls, options }) =>
				runAttempt(options, {
					setup: () => "Misty Isle",
					exercise: (map) => calls.push(`export ${map}`),
					verify: () => calls.push("verify"),
					teardown: () => calls.push("close"),
				}),
			verify: (outcome, { calls, runner }) => {
				expect(calls).toEqual([
					...steps,
					"exercise skipped: runner cancelled",
					"verify skipped: runner cancelled",
					"close",
				]);
				expect(failureOf(outcome)).toBe(runner.signal.reason);
			},
		}),
	);
}

test(
	"cancellation during verification fails the attempt even when the check and cleanup pass",
	mint({
		setup: () => ({
			runner: new AbortController(),
			cancelled: new Error("runner stopped during the map check"),
			events: [] as TestmintEvent[],
		}),
		exercise: ({ runner, cancelled, events }) =>
			runAttempt(
				{
					signal: runner.signal,
					cancellation: "respect-runner",
					sink: { emit: (event) => void events.push(event) },
				},
				{
					setup: () => "Misty Isle",
					exercise: (map) => map,
					verify: (map) => {
						runner.abort(cancelled);
						expect(map).toBe("Misty Isle");
					},
					teardown: (_, { signal }) => signal.throwIfAborted(),
				},
			),
		verify: (outcome, { cancelled, events }) => {
			expect(failureOf(outcome)).toBe(cancelled);
			expect(
				events.filter((event) => event.kind === "phase.end").slice(-2),
			).toMatchObject([
				{ phase: "verify", status: "passed" },
				{ phase: "teardown", status: "passed" },
			]);
			expect(events.at(-1)).toMatchObject({
				kind: "attempt.end",
				status: "failed",
				error: { message: cancelled.message },
			});
		},
	}),
);

for (const { title, interrupted, primary } of [
	{
		title: "a rejected verification keeps its error when the runner cancels",
		interrupted: "verify",
		primary: "mismatch",
	},
	{
		title: "cancellation during cleanup precedes the close error",
		interrupted: "teardown",
		primary: "cancelled",
	},
] as const) {
	test(
		title,
		mint({
			setup: () => ({
				runner: new AbortController(),
				cancelled: new Error("timeout"),
				mismatch: new Error("missing island"),
				closeFailed: new Error("page disconnected"),
			}),
			exercise: ({ runner, cancelled, mismatch, closeFailed }) =>
				runAttempt(
					{ signal: runner.signal, cancellation: "respect-runner" },
					{
						setup: () => "Misty Isle",
						exercise: (map) => map,
						verify: async () => {
							if (interrupted === "verify") {
								runner.abort(cancelled);
								throw mismatch;
							}
						},
						teardown: () => {
							if (interrupted === "teardown") runner.abort(cancelled);
							throw closeFailed;
						},
					},
				),
			verify: (outcome, errors) => {
				expectFailuresInOrder(
					failureOf(outcome),
					errors[primary],
					errors.closeFailed,
				);
			},
		}),
	);
}
