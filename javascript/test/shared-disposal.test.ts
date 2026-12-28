import { setImmediate } from "node:timers/promises";
import { afterEach, assert, expect, test, vi } from "vitest";
import {
	bindTemplate,
	executeDefinition,
	type SharedTools,
	type TestmintEvent,
} from "../src/core.js";
import {
	type RunAttempt,
	readRun,
	type SharedPreparation,
} from "../src/node.js";
import { summarizeRun } from "../src/run-summary.js";
import { mint } from "../src/vitest.js";
import { captureOutcome, failureOf } from "./capture-outcome.js";
import { onlyRun, recordingIn, runAdminPages } from "./saved-runs.js";
import { temporaryDirectory } from "./temporary-directory.js";

afterEach(() => {
	vi.useRealTimers();
});

test(
	"disposal waits for the deferred log flush before closing the shared service",
	mint({
		setup: async () => {
			vi.useFakeTimers({ toFake: ["performance"] });
			const log = recording();
			const pending: string[] = [];
			const written: string[] = [];
			const logsAtClose: string[] = [];
			const service = bindTemplate(
				{
					shared: async ({ scope }: SharedTools) => {
						const server = await scope.using(
							"service",
							() => {
								vi.advanceTimersByTime(6);
								return new URL("http://localhost:3000/");
							},
							() => {
								logsAtClose.push(...written);
								vi.advanceTimersByTime(4);
							},
						);
						scope.defer("flush logs", async () => {
							await setImmediate();
							written.push(...pending);
							vi.advanceTimersByTime(2);
						});
						return server;
					},
				},
				() => undefined,
			);
			const profiles = service.bind({
				setup: (base) => String(base),
				exercise: (base) => {
					const url = new URL("profiles", base);
					pending.push(url.pathname);
					return url;
				},
				verify: (url) => expect(url.pathname).toBe("/profiles"),
			});
			await executeDefinition(profiles, log.attempt("profiles"));
			return { service, log, logsAtClose };
		},
		exercise: ({ service }) => service.dispose(),
		verify: async (_, { log, logsAtClose }) => {
			expect(logsAtClose).toEqual(["/profiles"]);
			const run = await summarizeRun(log.events);
			expect(run.diagnostics).toEqual([]);
			expect(run.preparations).toHaveLength(1);
			const [setup] = run.preparations;
			assert(setup);
			expect(setup.resources).toHaveLength(2);
			expect(setup.durationMs).toBe(6);
			const [service, flush] = setup.resources;
			assert(service && flush);
			expect(service.acquisition).toEqual({ status: "passed", durationMs: 6 });
			expect(flush.acquisition).toBeUndefined();
			const flushed = expectRelease(flush, "flush logs", "passed", 2);
			const closed = expectRelease(service, "service", "passed", 4);
			expect(flushed).toBeLessThan(closed);
		},
	}),
);

test(
	"both pages pass with their own teardown times, then client cleanup in afterAll fails the Vitest suite",
	mint({
		setup: async ({ scope }) => ({
			directory: await temporaryDirectory(scope, "admin pages"),
			suite: {
				pages: [
					{ page: "profiles", teardownMs: 2 },
					{ page: "permissions", teardownMs: 5 },
				],
				clientCloseMs: 7,
				clientCloseError: "suite could not close the admin client",
				serviceCloseMs: 11,
			},
		}),
		exercise: ({ directory, suite }) =>
			captureOutcome(() => runAdminPages(directory, suite)),
		verify: async (outcome, { directory, suite }) => {
			const error = failureOf(outcome);
			expect(error).toMatchObject({ code: 1 });
			expect(String(error)).toContain(suite.clientCloseError);
			const run = await readRun(await onlyRun(directory));
			expect(run.failed).toBe(true);
			expect(run.incomplete).toBe(false);
			expect(run.preparations).toHaveLength(2);
			const [service, admin] = run.preparations;
			assert(service && admin);
			const clientEnd = expectRelease(
				onlyAcquisition(admin),
				"admin client",
				"failed",
				suite.clientCloseMs,
			);
			const serviceEnd = expectRelease(
				onlyAcquisition(service),
				"profile service",
				"passed",
				suite.serviceCloseMs,
			);
			expect(clientEnd).toBeLessThan(serviceEnd);
			const { events } = await recordingIn(directory);
			expect(releasedLabels(events)).toEqual([
				"admin client",
				"profile service",
			]);

			expect(run.attempts).toHaveLength(suite.pages.length);
			for (const [index, { page, teardownMs }] of suite.pages.entries()) {
				const attempt = run.attempts[index];
				assert(attempt);
				expect(attempt.title).toContain(page);
				expect(attempt.status).toBe("passed");
				const mode = index === 0 ? "wait" : "reuse";
				expect(attempt.sharedUses).toMatchObject([
					{ preparationId: service.preparationId, mode },
					{ preparationId: admin.preparationId, mode },
				]);
				expect(attemptEnd(attempt)).toBeLessThan(clientEnd);
				expectLocalTeardown(attempt, teardownMs, [
					"admin client",
					"profile service",
				]);
			}
		},
	}),
);

test(
	"failed admin preparation rolls back the client then the session once, even on retry",
	mint({
		setup: () => {
			vi.useFakeTimers({ toFake: ["performance"] });
			const { service, closed } = profileService();
			const denied = new Error("admin access denied");
			const timing = { authorize: 1, closeClient: 5, closeSession: 3 };
			const closeAfter = (ms: number) => async (resource: string) => {
				await setImmediate();
				vi.advanceTimersByTime(ms);
				closed.push(resource);
			};
			const connect = vi.fn(
				async (_service: unknown, { scope }: SharedTools) => {
					await scope.using(
						"session",
						() => "session",
						closeAfter(timing.closeSession),
					);
					await scope.using(
						"client",
						() => "client",
						closeAfter(timing.closeClient),
					);
					vi.advanceTimersByTime(timing.authorize);
					throw denied;
				},
			);
			const admin = service.extend({ shared: connect });
			return {
				service,
				closed,
				connect,
				denied,
				timing,
				adminPage: admin.bind(page),
				log: recording(),
			};
		},
		exercise: async ({ service, closed, adminPage, log }) => {
			const first = await captureOutcome(() =>
				executeDefinition(adminPage, log.attempt("first")),
			);
			const afterFirst = [...closed];
			const retry = await captureOutcome(() =>
				executeDefinition(adminPage, log.attempt("retry")),
			);
			await service.dispose();
			return { first, afterFirst, retry };
		},
		verify: async (
			{ first, afterFirst, retry },
			{ denied, closed, connect, log, timing },
		) => {
			expect(failureOf(first)).toBe(denied);
			expect(afterFirst).toEqual(["client", "session"]);
			expect(failureOf(retry)).toBe(denied);
			expect(connect).toHaveBeenCalledOnce();
			expect(closed).toEqual(["client", "session", "service"]);
			expect(releasedLabels(log.events)).toEqual(closed);

			const run = await summarizeRun(log.events);
			expect(run.diagnostics).toEqual([]);
			expect(run.preparations).toHaveLength(2);
			const [service, admin] = run.preparations;
			assert(service && admin);
			expect(onlyAcquisition(service)).toMatchObject({
				label: "service",
				release: { status: "passed" },
			});
			expect(admin.resources).toHaveLength(2);
			expect(admin).toMatchObject({
				status: "failed",
				durationMs: timing.authorize,
			});
			const [session, client] = admin.resources;
			assert(session && client);
			expect(session.acquisition?.status).toBe("passed");
			expect(client.acquisition?.status).toBe("passed");
			const { closeClient, closeSession } = timing;
			const clientEnd = expectRelease(client, "client", "passed", closeClient);
			const sessionEnd = expectRelease(
				session,
				"session",
				"passed",
				closeSession,
			);
			expect(clientEnd).toBeLessThan(sessionEnd);
			expect(run.attempts).toHaveLength(2);
			const [initial, repeated] = run.attempts;
			assert(initial && repeated);
			expect(sessionEnd).toBeLessThan(attemptEnd(initial));
			expect(initial.sharedUses.at(-1)).toMatchObject({
				preparationId: admin.preparationId,
				mode: "wait",
				waitMs: timing.authorize + closeClient + closeSession,
			});
			expect(repeated.sharedUses.at(-1)).toMatchObject({
				preparationId: admin.preparationId,
				mode: "reuse",
				waitMs: 0,
			});
			for (const attempt of run.attempts) {
				expect(attempt.status).toBe("failed");
				expectLocalTeardown(attempt, 0, ["session", "client", "service"]);
			}
		},
	}),
);

for (const { name, delayed, expectedReports } of [
	{
		name: "without reporting, disposal waits for service cleanup before returning the original client error",
		delayed: undefined,
		expectedReports: [],
	},
	{
		name: "a slow client report lets service cleanup proceed and finishes before disposal rejects",
		delayed: "client",
		expectedReports: ["client", "service"],
	},
	{
		name: "disposal waits for the service report even after the client fails to close",
		delayed: "service",
		expectedReports: ["client", "service"],
	},
]) {
	test(
		name,
		mint({
			setup: async () => {
				const { service, closed, serviceClosed } = profileService();
				const failure = new Error("client close failed");
				const admin = service.extend({
					shared: (_: unknown, { scope }: SharedTools) =>
						scope.using(
							"client",
							() => ({}),
							async () => {
								await setImmediate();
								closed.push("client");
								throw failure;
							},
						),
				});
				const reports: string[] = [];
				const servicePage = service.bind(page);
				const adminPage = admin.bind(page);
				const options = delayed
					? { sink: slowReleaseSink(delayed, serviceClosed, reports) }
					: {};
				await executeDefinition(servicePage, options);
				await executeDefinition(adminPage, options);
				return { service, closed, failure, reports };
			},
			exercise: async ({ service, closed, reports }) => {
				const outcome = await captureOutcome(service.dispose);
				return {
					outcome,
					closedAtRejection: [...closed],
					reportedAtRejection: [...reports],
				};
			},
			verify: (
				{ outcome, closedAtRejection, reportedAtRejection },
				{ failure },
			) => {
				expect(failureOf(outcome)).toBe(failure);
				expect(closedAtRejection).toEqual(["client", "service"]);
				expect(reportedAtRejection.sort()).toEqual(expectedReports);
			},
		}),
	);
}

test(
	"when the worker stops mid-client release, both client and service release costs remain unknown",
	mint({
		setup: async () => {
			const { service } = profileService();
			const admin = service.extend({
				shared: (_: unknown, { scope }: SharedTools) =>
					scope.using(
						"client",
						() => ({}),
						() => undefined,
					),
			});
			const log = recording();
			await executeDefinition(admin.bind(page), log.attempt("profiles"));
			await service.dispose();
			const started = log.events.findIndex(
				(event) =>
					event.kind === "resource.start" &&
					event.operation === "release" &&
					event.label === "client",
			);
			if (started < 0) throw new Error("Missing client release start");
			return log.events.slice(0, started + 1);
		},
		exercise: (events) => summarizeRun(events),
		verify: (run) => {
			expect(run.attempts).toMatchObject([{ status: "passed" }]);
			expect(run.preparations).toHaveLength(2);
			const [service, admin] = run.preparations;
			assert(service && admin);
			for (const [setup, label] of [
				[service, "service"],
				[admin, "client"],
			] as const) {
				const resource = onlyAcquisition(setup);
				expect(resource.label).toBe(label);
				expect(resource.release).toEqual({ status: "unknown" });
				expect(resource.releaseSeq).toBeUndefined();
				expect(run.diagnostics).toContainEqual(
					expect.stringContaining(setup.preparationId),
				);
			}
			expect(run.diagnostics).toHaveLength(2);
		},
	}),
);

const page = {
	setup: () => undefined,
	exercise: () => undefined,
	verify: () => undefined,
};

function profileService() {
	const closed: string[] = [];
	let signalClosed = () => {};
	const serviceClosed = new Promise<void>((resolve) => {
		signalClosed = resolve;
	});
	const service = bindTemplate(
		{
			shared: ({ scope }: SharedTools) =>
				scope.using(
					"service",
					() => ({}),
					async () => {
						await setImmediate();
						closed.push("service");
						signalClosed();
					},
				),
		},
		() => undefined,
	);
	return { service, closed, serviceClosed };
}

function slowReleaseSink(
	delayed: string,
	serviceClosed: Promise<void>,
	reports: string[],
) {
	return {
		async emit(event: TestmintEvent) {
			if (event.kind !== "resource.end" || event.operation !== "release")
				return;
			if (event.label === delayed) {
				await serviceClosed;
				await setImmediate();
			}
			reports.push(event.label);
		},
	};
}

function recording() {
	const events: TestmintEvent[] = [];
	let seq = 0;
	return {
		events,
		attempt(attemptId: string) {
			return {
				sink: {
					emit(event: TestmintEvent) {
						events.push(event);
					},
				},
				nextEventSequence: () => seq++,
				eventContext: {
					attemptId,
					producerId: "worker",
					testId: attemptId,
					title: attemptId,
					runId: "admin",
				},
			};
		},
	};
}

function onlyAcquisition(setup: SharedPreparation) {
	expect(setup.status).toBe("passed");
	expect(setup.resources).toHaveLength(1);
	const [resource] = setup.resources;
	assert(resource);
	expect(resource.acquisition?.status).toBe("passed");
	return resource;
}

function expectRelease(
	resource: SharedPreparation["resources"][number],
	label: string,
	status: "passed" | "failed",
	durationMs: number,
) {
	expect(resource.label).toBe(label);
	expect(resource.release).toEqual({ status, durationMs });
	assert.isDefined(resource.releaseSeq);
	return resource.releaseSeq;
}

function releasedLabels(events: TestmintEvent[]) {
	return events
		.filter((event) => event.kind === "resource.end")
		.filter((event) => event.operation === "release")
		.map((event) => event.label);
}

function attemptEnd(attempt: RunAttempt) {
	const end = attempt.events.at(-1);
	assert(end?.kind === "attempt.end");
	return end.seq;
}

function expectLocalTeardown(
	attempt: RunAttempt,
	durationMs: number,
	sharedLabels: string[],
) {
	expect(
		attempt.phases.find((phase) => phase.phase === "teardown"),
	).toMatchObject({ status: "passed", durationMs });
	const labels = attempt.resources.map((resource) => resource.label);
	for (const label of sharedLabels) expect(labels).not.toContain(label);
}
