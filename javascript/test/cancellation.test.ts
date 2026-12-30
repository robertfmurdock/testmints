import { expect, test } from "vitest";
import {
	executeDefinition,
	type TestmintEvent,
	validateDefinition,
} from "../src/index.js";
import { mint } from "../src/vitest.js";
import { captureOutcome, failureOf } from "./capture-outcome.js";

test(
	"checking the signal after loading a map stops export and retains the page close failure",
	mint({
		setup: () => {
			const controller = new AbortController();
			const cancelled = new Error("map maker cancelled export");
			const closeFailed = new Error("browser disconnected");
			const calls: string[] = [];
			const page = {
				loadMap: () =>
					Promise.resolve().then(() => {
						controller.abort(cancelled);
						calls.push("map loaded");
					}),
				exportXml: () => calls.push("export"),
			};
			const scenario = validateDefinition({
				setup: ({ scope }) =>
					scope.using(
						"map page",
						() => page,
						(_, { signal }) => {
							signal.throwIfAborted();
							calls.push("close");
							throw closeFailed;
						},
					),
				exercise: async (page, { signal }) => {
					await page.loadMap();
					signal.throwIfAborted();
					page.exportXml();
				},
				verify: () => calls.push("verify"),
			});
			return {
				scenario,
				signal: controller.signal,
				calls,
				cancelled,
				closeFailed,
			};
		},
		exercise: ({ scenario, signal }) =>
			captureOutcome(() => executeDefinition(scenario, { signal })),
		verify: (outcome, { calls, cancelled, closeFailed }) => {
			expect(calls).toEqual(["map loaded", "close"]);
			const failure = failureOf(outcome);
			if (!(failure instanceof AggregateError)) throw failure;
			expect(failure.errors).toHaveLength(2);
			expect(failure.errors[0]).toBe(cancelled);
			expect(failure.errors[1]).toBe(closeFailed);
		},
	}),
);

test(
	"an already cancelled attempt never starts opening a map",
	mint({
		setup: () => {
			const calls: string[] = [];
			const scenario = validateDefinition({
				setup: () => calls.push("open"),
				exercise: () => calls.push("export"),
				verify: () => calls.push("verify"),
				teardown: () => calls.push("close"),
			});
			return { scenario, calls, signal: AbortSignal.abort(null) };
		},
		exercise: ({ scenario, signal, calls }) =>
			captureOutcome(() =>
				executeDefinition(scenario, {
					signal,
					cancellation: "respect-runner",
					sink: {
						emit(event) {
							if (event.kind === "phase.start")
								calls.push(`reported start of ${event.phase}`);
						},
					},
				}),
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
		setup: () => {
			const runner = new AbortController();
			const cancelled = new Error("export timed out");
			const calls: string[] = [];
			const scenario = validateDefinition({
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
			});
			return { scenario, signal: runner.signal, calls, cancelled };
		},
		exercise: ({ scenario, signal }) =>
			captureOutcome(() =>
				executeDefinition(scenario, { signal, cancellation: "respect-runner" }),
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

for (const { title, cancel, options, expected } of [
	{
		title:
			"cancelling the save leaves the attempt free to verify the recovered draft",
		cancel: "application",
		options: { cancellation: "respect-runner" },
		expected: ["draft: Misty Isle"],
	},
	{
		title:
			"cancelling the attempt skips verification even if the save recovered a draft",
		cancel: "runner",
		options: { cancellation: "respect-runner" },
		expected: [],
	},
	{
		title:
			"without the opt-in a suite can still verify a draft recovered from runner cancellation",
		cancel: "runner",
		options: {},
		expected: ["draft: Misty Isle"],
	},
] as const) {
	test(
		title,
		mint({
			setup: () => {
				const runner = new AbortController();
				const save = cancel === "runner" ? runner : new AbortController();
				const verified: string[] = [];
				const scenario = validateDefinition({
					setup: () => "Misty Isle",
					exercise: (name) => {
						save.abort();
						return save.signal.aborted ? `draft: ${name}` : "published";
					},
					verify: (result) => verified.push(result),
				});
				return { scenario, runner, verified };
			},
			exercise: ({ scenario, runner }) =>
				captureOutcome(() =>
					executeDefinition(scenario, { signal: runner.signal, ...options }),
				),
			verify: (outcome, { verified, runner }) => {
				expect(verified).toEqual(expected);
				if (expected.length === 0)
					expect(failureOf(outcome)).toBe(runner.signal.reason);
				else expect(outcome.ok).toBe(true);
			},
		}),
	);
}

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
				const scenario = validateDefinition({
					setup: () => "Misty Isle",
					exercise: (map) => calls.push(`export ${map}`),
					verify: () => calls.push("verify"),
					teardown: () => calls.push("close"),
				});
				return { runner, calls, scenario };
			},
			exercise: ({ runner, calls, scenario }) =>
				captureOutcome(() =>
					executeDefinition(scenario, {
						signal: runner.signal,
						cancellation: "respect-runner",
						sink: {
							async emit(event) {
								if (
									interruption === "reporting" &&
									event.kind === "phase.start" &&
									event.phase === "exercise"
								) {
									await Promise.resolve();
									runner.abort();
								}
								if (event.kind === "phase.end" && event.status === "skipped") {
									calls.push(`${event.phase} skipped: ${event.reason}`);
								}
							},
						},
						executePhase: async (phase, action) => {
							if (phase === "exercise") {
								calls.push("enter step");
								if (interruption === "the runner step") {
									await Promise.resolve();
									runner.abort();
								}
							}
							return action();
						},
					}),
				),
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
		setup: () => {
			const runner = new AbortController();
			const cancelled = new Error("runner stopped during the map check");
			const events: TestmintEvent[] = [];
			const scenario = validateDefinition({
				setup: () => "Misty Isle",
				exercise: (map) => map,
				verify: (map) => {
					runner.abort(cancelled);
					expect(map).toBe("Misty Isle");
				},
				teardown: (_, { signal }) => signal.throwIfAborted(),
			});
			return { scenario, signal: runner.signal, events, cancelled };
		},
		exercise: ({ scenario, signal, events }) =>
			captureOutcome(() =>
				executeDefinition(scenario, {
					signal,
					cancellation: "respect-runner",
					sink: { emit: (event) => void events.push(event) },
				}),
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

for (const { title, interrupted } of [
	{
		title: "a rejected verification keeps its error when the runner cancels",
		interrupted: "verify",
	},
	{
		title: "cancellation during cleanup precedes the close error",
		interrupted: "teardown",
	},
]) {
	test(
		title,
		mint({
			setup: () => {
				const runner = new AbortController();
				const cancelled = new Error("timeout");
				const mismatch = new Error("missing island");
				const closeFailed = new Error("page disconnected");
				const scenario = validateDefinition({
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
				});
				return {
					scenario,
					signal: runner.signal,
					cancelled,
					mismatch,
					closeFailed,
				};
			},
			exercise: ({ scenario, signal }) =>
				captureOutcome(() =>
					executeDefinition(scenario, {
						signal,
						cancellation: "respect-runner",
					}),
				),
			verify: (outcome, { mismatch, cancelled, closeFailed }) => {
				const failure = failureOf(outcome);
				if (!(failure instanceof AggregateError)) throw failure;
				expect(failure.errors).toHaveLength(2);
				expect(failure.errors[0]).toBe(
					interrupted === "verify" ? mismatch : cancelled,
				);
				expect(failure.errors[1]).toBe(closeFailed);
			},
		}),
	);
}
