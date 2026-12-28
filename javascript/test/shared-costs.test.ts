import { afterEach, assert, expect, test, vi } from "vitest";
import {
	createTemplate,
	executeDefinition,
	type TestmintEvent,
} from "../src/core.js";
import { readRun } from "../src/node.js";
import { summarizeRun } from "../src/run-summary.js";
import { mint } from "../src/vitest.js";
import { captureOutcome, failureOf } from "./capture-outcome.js";
import { recordSeparateLogins } from "./saved-runs.js";
import { expectFreshPreparation, expectReuse } from "./shared-preparation.js";

afterEach(() => {
	vi.useRealTimers();
});

function profileRecording() {
	const events: TestmintEvent[] = [];
	vi.useFakeTimers({ toFake: ["setTimeout", "clearTimeout", "performance"] });
	return {
		events,
		attempt(attemptId: string) {
			return {
				sink: {
					emit(event: TestmintEvent) {
						events.push(event);
					},
				},
				eventContext: {
					runId: "profiles",
					producerId: "worker",
					attemptId,
					testId: attemptId,
					title: attemptId,
				},
			};
		},
	};
}

function delay(ms: number) {
	return new Promise<void>((resolve) => setTimeout(resolve, ms));
}

test(
	"two overlapping setups wait for one login and a third reuses it",
	mint({
		setup: () => {
			const recording = profileRecording();
			const loginMs = 10;
			const openProfileMs = 2;
			const secondArrivalMs = 4;
			const login = vi.fn(async () => {
				await delay(loginMs);
				return { token: "private-member-token" };
			});
			const memberMint = createTemplate({ shared: login });
			const profile = memberMint({
				setup: async ({ token }) => {
					await delay(openProfileMs);
					return token;
				},
				exercise: (token) => token.length,
				verify: (length) => expect(length).toBeGreaterThan(0),
			});
			return {
				login,
				profile,
				recording,
				loginMs,
				openProfileMs,
				secondArrivalMs,
			};
		},
		exercise: async ({ profile, recording, secondArrivalMs }) => {
			const first = executeDefinition(profile, recording.attempt("first"));
			await vi.advanceTimersByTimeAsync(secondArrivalMs);
			const second = executeDefinition(profile, recording.attempt("second"));
			await vi.runAllTimersAsync();
			await Promise.all([first, second]);
			const third = executeDefinition(profile, recording.attempt("third"));
			await vi.runAllTimersAsync();
			await third;
			return summarizeRun(recording.events);
		},
		verify: (
			{ preparations, attempts, diagnostics },
			{ login, recording, loginMs, openProfileMs, secondArrivalMs },
		) => {
			expect(login).toHaveBeenCalledOnce();
			expect(JSON.stringify(recording.events)).not.toContain(
				"private-member-token",
			);
			expect(
				recording.events.filter((event) => event.kind === "shared.prepare"),
			).toHaveLength(1);
			expect(diagnostics).toEqual([]);
			expect(preparations).toMatchObject([
				{ status: "passed", durationMs: loginMs },
			]);
			const [loginCost] = preparations;
			assert(loginCost);
			for (const { attemptId, mode, waitMs } of [
				{ attemptId: "first", mode: "wait", waitMs: loginMs },
				{
					attemptId: "second",
					mode: "wait",
					waitMs: loginMs - secondArrivalMs,
				},
				{ attemptId: "third", mode: "reuse", waitMs: 0 },
			]) {
				const attempt = attempts.find((a) => a.attemptId === attemptId);
				assert(attempt);
				expect(attempt.sharedUses).toMatchObject([
					{ preparationId: loginCost.preparationId, mode, waitMs },
				]);
				expect(
					attempt.phases.find((phase) => phase.phase === "setup")?.durationMs,
				).toBe(waitMs + openProfileMs);
			}
		},
	}),
);

test(
	"when loading a member profile fails, Vitest retries with the same login and the admin signs in separately",
	mint({
		setup: ({ scope }) =>
			recordSeparateLogins(scope, [
				{ login: "member", request: "offline once" },
				{ login: "admin", request: "passes" },
			]),
		exercise: (directory) => readRun(directory),
		verify: (run) => {
			expect(run.incomplete).toBe(false);
			expect(run.attempts).toHaveLength(3);
			const first = run.attempts.find((attempt) => attempt.status === "failed");
			const retry = run.attempts.find(
				(attempt) =>
					attempt.status === "passed" && attempt.testId === first?.testId,
			);
			const admin = run.attempts.find((attempt) =>
				attempt.title.includes("admin profile"),
			);
			assert(first && retry && admin);

			expect(first.title).toContain("member profile");
			const request = first.phases.find((phase) => phase.phase === "exercise");
			expect(request).toMatchObject({
				status: "failed",
				error: { message: "Temporarily offline" },
			});
			const memberLogin = expectFreshPreparation(run, first);
			expect(retry.title).toBe(first.title);
			expectReuse(retry, memberLogin);

			expect(admin.status).toBe("passed");
			expect(admin.producerId).toBe(first.producerId);
			const adminLogin = expectFreshPreparation(run, admin);
			expect(adminLogin.preparationId).not.toBe(memberLogin.preparationId);
			expect(run.preparations).toHaveLength(2);
		},
	}),
);

test(
	"a rejected login is measured once and the next attempt reuses the rejection",
	mint({
		setup: () => {
			const recording = profileRecording();
			const denied = new Error("Login denied");
			const login = vi.fn(async () => {
				vi.advanceTimersByTime(7);
				throw denied;
			});
			const memberMint = createTemplate({ shared: login });
			const profile = memberMint({
				setup: () => undefined,
				exercise: () => undefined,
				verify: () => undefined,
			});
			return { profile, denied, recording, login };
		},
		exercise: async ({ profile, recording }) => {
			const first = await captureOutcome(() =>
				executeDefinition(profile, recording.attempt("first")),
			);
			const next = await captureOutcome(() =>
				executeDefinition(profile, recording.attempt("next")),
			);
			return { first, next, run: await summarizeRun(recording.events) };
		},
		verify: ({ first, next, run }, { denied, login }) => {
			expect(login).toHaveBeenCalledOnce();
			expect(failureOf(first)).toBe(denied);
			expect(failureOf(next)).toBe(denied);
			expect(run.diagnostics).toEqual([]);
			expect(run.preparations).toMatchObject([
				{ status: "failed", durationMs: 7 },
			]);
			const [loginCost] = run.preparations;
			assert(loginCost);
			expect(run.attempts).toMatchObject([
				{
					attemptId: "first",
					status: "failed",
					sharedUses: [
						{ mode: "wait", waitMs: 7, preparationId: loginCost.preparationId },
					],
				},
				{
					attemptId: "next",
					status: "failed",
					sharedUses: [
						{
							mode: "reuse",
							waitMs: 0,
							preparationId: loginCost.preparationId,
						},
					],
				},
			]);
		},
	}),
);
