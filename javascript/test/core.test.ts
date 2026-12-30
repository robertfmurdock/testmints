// noinspection SpellCheckingInspection

import { setTimeout as delay } from "node:timers/promises";
import { expect, test, vi } from "vitest";
import {
	executeDefinition,
	type TestmintEvent,
	validateDefinition,
} from "../src/index.js";
import { mint } from "../src/vitest.js";
import { captureOutcome, failureOf } from "./capture-outcome.js";

function aggregateError(error: unknown): AggregateError {
	expect(error).toBeInstanceOf(AggregateError);
	if (error instanceof AggregateError) return error;
	throw new Error("Expected an AggregateError.");
}

test(
	"the executor awaits setup, exercise, verify, and teardown in order",
	mint({
		setup: () => {
			const calls: string[] = [];
			const scenario = validateDefinition({
				setup: async () => {
					await delay(0);
					calls.push("setup");
					return 2;
				},
				exercise: async (input) => {
					await delay(0);
					calls.push(`exercise:${input}`);
					return input * 3;
				},
				verify: async (output, input) => {
					await delay(0);
					calls.push(`verify:${input}:${output}`);
				},
				teardown: async (input) => {
					calls.push("teardown started");
					await delay(0);
					calls.push(`teardown:${input}`);
				},
			});
			return { scenario, calls };
		},
		exercise: ({ scenario }) => executeDefinition(scenario),
		verify: (_, { calls }) =>
			expect(calls).toEqual([
				"setup",
				"exercise:2",
				"verify:2:6",
				"teardown started",
				"teardown:2",
			]),
	}),
);

test(
	"a setup failure closes the transaction before its connection and skips later phases",
	mint({
		setup: () => {
			const calls: string[] = [];
			const unavailable = new Error("member table unavailable");
			const scenario = validateDefinition({
				setup: async ({ scope }) => {
					await scope.using(
						"connection",
						() => "database",
						(name) => calls.push(`disconnect ${name}`),
					);
					await scope.using(
						"transaction",
						() => "import",
						(name) => calls.push(`roll back ${name}`),
					);
					throw unavailable;
				},
				exercise: () => calls.push("import members"),
				verify: () => calls.push("verify import"),
				teardown: () => calls.push("teardown"),
			});
			return { scenario, unavailable, calls };
		},
		exercise: ({ scenario }) =>
			captureOutcome(() => executeDefinition(scenario)),
		verify: (outcome, { unavailable, calls }) => {
			expect(failureOf(outcome)).toBe(unavailable);
			expect(calls).toEqual(["roll back import", "disconnect database"]);
		},
	}),
);

test(
	"a failed download skips verification but lets teardown use the session before release",
	mint({
		setup: () => {
			const calls: string[] = [];
			const offline = new Error("report service offline");
			const scenario = validateDefinition({
				setup: ({ scope }) =>
					scope.using(
						"session",
						() => "Ada",
						(member) => calls.push(`sign out ${member}`),
					),
				exercise: (member) => {
					calls.push(`download for ${member}`);
					throw offline;
				},
				verify: () => calls.push("verify report"),
				teardown: (member) => calls.push(`save diagnostics for ${member}`),
			});
			return { scenario, calls, offline };
		},
		exercise: ({ scenario }) =>
			captureOutcome(() => executeDefinition(scenario)),
		verify: (outcome, { calls, offline }) => {
			expect(failureOf(outcome)).toBe(offline);
			expect(calls).toEqual([
				"download for Ada",
				"save diagnostics for Ada",
				"sign out Ada",
			]);
		},
	}),
);

test(
	"a verification error stays first when teardown and release also fail",
	mint({
		setup: () => {
			const mismatch = new Error("wrong member");
			const diagnostics = new Error("cannot save diagnostics");
			const disconnect = new Error("cannot close session");
			const scenario = validateDefinition({
				setup: ({ scope }) =>
					scope.using(
						"session",
						() => "Ada",
						() => {
							throw disconnect;
						},
					),
				exercise: (member) => member,
				verify: () => {
					throw mismatch;
				},
				teardown: () => {
					throw diagnostics;
				},
			});
			return { scenario, mismatch, diagnostics, disconnect };
		},
		exercise: ({ scenario }) =>
			captureOutcome(() => executeDefinition(scenario)),
		verify: (outcome, { mismatch, diagnostics, disconnect }) => {
			const failure = aggregateError(failureOf(outcome));
			expect(failure.errors).toHaveLength(3);
			expect(failure.errors[0]).toBe(mismatch);
			expect(failure.errors[1]).toBe(diagnostics);
			expect(failure.errors[2]).toBe(disconnect);
		},
	}),
);

test(
	"teardown records the last search before deferred cleanup clears history",
	mint({
		setup: () => {
			const calls: string[] = [];
			const scenario = validateDefinition({
				setup: ({ scope }) => {
					scope.defer("clear history", () => calls.push("clear history"));
					return { query: "Ada" };
				},
				exercise: ({ query }) => query.toLowerCase(),
				verify: (query) => expect(query).toBe("ada"),
				teardown: ({ query }) => calls.push(`last search: ${query}`),
			});
			return { scenario, calls };
		},
		exercise: ({ scenario }) => executeDefinition(scenario),
		verify: (_, { calls }) =>
			expect(calls).toEqual(["last search: Ada", "clear history"]),
	}),
);

test(
	"a rejection without a reason still fails the attempt",
	mint({
		setup: () => ({
			sink: recordingSink(),
			scenario: validateDefinition({
				setup: () => Promise.reject(undefined),
				exercise: () => undefined,
				verify: () => undefined,
			}),
		}),
		exercise: ({ scenario, sink }) =>
			captureOutcome(() => executeDefinition(scenario, { sink })),
		verify: (outcome, { sink }) => {
			expect(outcome).toStrictEqual({ ok: false, error: undefined });
			expect(sink.events.at(-1)).toMatchObject({
				kind: "attempt.end",
				status: "failed",
			});
		},
	}),
);

test(
	"adapter callers share their signal with active phases while cleanup gets a fresh signal",
	mint({
		setup: (): { controller: AbortController; active: AbortSignal[] } => ({
			controller: new AbortController(),
			active: [],
		}),
		exercise: async ({ controller, active }) => {
			let cleanup: AbortSignal | undefined;
			await executeDefinition(
				validateDefinition({
					setup: ({ signal }) => {
						active.push(signal);
						return undefined;
					},
					exercise: (_input, { signal }) => active.push(signal),
					verify: (_output, _input, { signal }) => active.push(signal),
					teardown: (_input, { signal }) => {
						cleanup = signal;
					},
				}),
				{ signal: controller.signal },
			);
			return cleanup;
		},
		verify: (cleanup, { controller, active }) => {
			expect(active).toEqual([
				controller.signal,
				controller.signal,
				controller.signal,
			]);
			expect(cleanup).not.toBe(controller.signal);
			expect(cleanup?.aborted).toBe(false);
		},
	}),
);

function recordingSink() {
	const events: TestmintEvent[] = [];
	return {
		events,
		emit(event: TestmintEvent) {
			events.push(event);
		},
	};
}

test(
	"a successful attempt reports the start and outcome of every phase",
	mint({
		setup: () => ({
			sink: recordingSink(),
			scenario: validateDefinition({
				setup: () => "Ada",
				exercise: (name) => `Hello, ${name}`,
				verify: (greeting, name) => expect(greeting).toBe(`Hello, ${name}`),
			}),
		}),
		exercise: ({ scenario, sink }) => executeDefinition(scenario, { sink }),
		verify: (_, { sink }) =>
			expect(sink.events).toMatchObject([
				{ kind: "attempt.start" },
				{ kind: "phase.start", phase: "setup" },
				{ kind: "phase.end", phase: "setup", status: "passed" },
				{ kind: "phase.start", phase: "exercise" },
				{ kind: "phase.end", phase: "exercise", status: "passed" },
				{ kind: "phase.start", phase: "verify" },
				{ kind: "phase.end", phase: "verify", status: "passed" },
				{ kind: "phase.start", phase: "teardown" },
				{ kind: "phase.end", phase: "teardown", status: "passed" },
				{ kind: "attempt.end", status: "passed" },
			]),
	}),
);

test(
	"after a setup failure the report distinguishes skipped phases from successful teardown",
	mint({
		setup: () => {
			const unavailable = new Error("database unavailable");
			const scenario = validateDefinition({
				setup: () => {
					throw unavailable;
				},
				exercise: () => undefined,
				verify: () => undefined,
			});
			return { scenario, unavailable, sink: recordingSink() };
		},
		exercise: ({ scenario, sink }) =>
			captureOutcome(() => executeDefinition(scenario, { sink })),
		verify: (outcome, { sink, unavailable }) => {
			expect(failureOf(outcome)).toBe(unavailable);
			expect(
				sink.events.filter((event) => event.kind === "phase.end"),
			).toMatchObject([
				{ phase: "setup", status: "failed" },
				{ phase: "exercise", status: "skipped", reason: "setup failed" },
				{ phase: "verify", status: "skipped", reason: "setup failed" },
				{ phase: "teardown", status: "passed" },
			]);
		},
	}),
);

test(
	"a producer sequence remains monotonic across separate attempts",
	mint({
		setup: (): { sequences: number[] } => ({ sequences: [] }),
		exercise: async ({ sequences }) => {
			let nextSequence = 0;
			const options = {
				nextEventSequence: () => nextSequence++,
				sink: {
					emit: (event: { seq: number }) => void sequences.push(event.seq),
				},
			};
			const definition = validateDefinition({
				setup: () => undefined,
				exercise: () => undefined,
				verify: () => undefined,
			});
			await executeDefinition(definition, options);
			await executeDefinition(definition, options);
			return sequences;
		},
		verify: (sequences) => {
			expect(sequences).toHaveLength(20);
			expect(sequences).toEqual(sequences.map((_sequence, index) => index));
		},
	}),
);

function unavailableSink() {
	return {
		emit: vi.fn(async () => {
			throw new Error("reporting unavailable");
		}),
	};
}

test(
	"a reporting outage still lets a passing attempt verify and clean up",
	mint({
		setup: () => {
			const calls: string[] = [];
			const scenario = validateDefinition({
				setup: () => new Response("Member: Ada"),
				exercise: (report) => report.text(),
				verify: (text) => calls.push(`verified ${text}`),
				teardown: () => calls.push("teardown"),
			});
			return { scenario, calls, sink: unavailableSink() };
		},
		exercise: ({ scenario, sink }) => executeDefinition(scenario, { sink }),
		verify: (_, { calls, sink }) => {
			expect(sink.emit).toHaveBeenCalled();
			expect(calls).toEqual(["verified Member: Ada", "teardown"]);
		},
	}),
);

test(
	"a reporting outage preserves the verification error and waits for the account to be released",
	mint({
		setup: () => {
			const primary = new Error("verification failed");
			const releases: string[] = [];
			const scenario = validateDefinition({
				setup: ({ scope }) =>
					scope.using(
						"account",
						() => "Ada",
						async (account) => {
							await delay(0);
							releases.push(account);
						},
					),
				exercise: (account) => account,
				verify: () => {
					throw primary;
				},
			});
			return { scenario, primary, releases, sink: unavailableSink() };
		},
		exercise: ({ scenario, sink }) =>
			captureOutcome(() => executeDefinition(scenario, { sink })),
		verify: (outcome, { primary, releases, sink }) => {
			expect.soft(sink.emit).toHaveBeenCalled();
			expect.soft(outcome.ok).toBe(false);
			expect.soft(failureOf(outcome)).toBe(primary);
			expect.soft(releases).toEqual(["Ada"]);
		},
	}),
);

test(
	"a registered test still calls its original verification after the definition changes",
	mint({
		setup: () => {
			const calls: string[] = [];
			const definition = {
				setup: () => 1,
				exercise: (input: number) => input + 1,
				verify: () => calls.push("original"),
			};
			const registered = validateDefinition(definition);
			definition.verify = () => calls.push("replacement");
			return { calls, registered };
		},
		exercise: ({ registered }) => executeDefinition(registered),
		verify: (_, { calls }) => expect(calls).toEqual(["original"]),
	}),
);

test(
	"a misspelled teardown on a plain object is rejected before setup opens a session",
	mint({
		setup: () => {
			const calls: string[] = [];
			const definition = {
				setup: () => {
					calls.push("open session");
					return "Ada";
				},
				exercise: (member: string) => member.toUpperCase(),
				verify: (name: string) => expect(name).toBe("ADA"),
				tearDown: () => calls.push("close session"),
			};
			return { definition, calls };
		},
		exercise: ({ definition }) =>
			captureOutcome(() => executeDefinition(validateDefinition(definition))),
		verify: (outcome, { calls }) => {
			expect(calls).toEqual([]);
			expect(failureOf(outcome)).toEqual(
				new TypeError("Unknown Testmint definition key: tearDown"),
			);
		},
	}),
);

function validateUnknown(candidate: unknown) {
	// JavaScript callers can pass any value; this suite verifies the runtime boundary.
	// @ts-expect-error The public TypeScript API correctly refuses unknown input.
	return validateDefinition(candidate);
}

const complete = {
	setup: () => "Ada",
	exercise: (name: string) => name.toUpperCase(),
	verify: (name: string) => expect(name).toBe("ADA"),
};

for (const { mistake, definition, message } of [
	{
		mistake: "null",
		definition: null,
		message: "A Testmint definition must be an object.",
	},
	{
		mistake: "an array",
		definition: [],
		message: "A Testmint definition must be an object.",
	},
	{
		mistake: "missing verification",
		definition: { setup: complete.setup, exercise: complete.exercise },
		message: "Testmint definition requires a callable verify phase.",
	},
	{
		mistake: "a non-callable teardown",
		definition: { ...complete, teardown: true },
		message: "Testmint teardown must be a function when provided.",
	},
]) {
	test(
		`definition validation rejects ${mistake}`,
		mint({
			setup: () => definition,
			exercise: (candidate) => captureOutcome(() => validateUnknown(candidate)),
			verify: (outcome) =>
				expect(outcome).toEqual({ ok: false, error: new TypeError(message) }),
		}),
	);
}
