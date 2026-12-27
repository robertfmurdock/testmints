import { writeFile } from "node:fs/promises";
import { resolve } from "node:path";
import { assert, expect, test } from "vitest";
import { summarizeRecording } from "../src/attempt-recording.js";
import type { EventPayload } from "../src/core.js";
import type { ResourceScope } from "../src/index.js";
import { readRun } from "../src/node.js";
import { readManifest } from "../src/reporting.js";
import { mint } from "../src/vitest.js";
import { producerEvents, recordVitestRun } from "./saved-runs.js";

async function dashboardRun(scope: ResourceScope) {
	const directory = await recordVitestRun(
		scope,
		"passed",
		"test/fixtures/dashboard.case.ts",
	);
	const [producer] = (await readManifest(directory)).producerFiles;
	if (!producer) throw new Error("Missing dashboard recording");
	const file = resolve(directory, "events", producer);
	const events = await producerEvents(file);
	const completed = events.filter((event) => event.kind === "resource.end");
	const startup = completed.find((event) => event.operation === "acquire");
	const shutdown = completed.find((event) => event.operation === "release");
	const clearHistory = completed.find((event) => event.operation === "defer");
	if (!startup || !shutdown || !clearHistory)
		throw new Error("Missing dashboard events");
	return { directory, file, events, startup, shutdown, clearHistory };
}

test(
	"each test reports only its own server or history cleanup",
	mint({
		setup: ({ scope }) => dashboardRun(scope),
		exercise: ({ directory }) => readRun(directory),
		verify: (
			{ attempts, incomplete },
			{ startup, shutdown, clearHistory, events },
		) => {
			expect(incomplete).toBe(false);
			expect(attempts).toHaveLength(2);
			expect(startup.attemptId).not.toBe(clearHistory.attemptId);
			const [server, history] = attempts;
			assert(server && history);
			expect(server.title).toContain("the dashboard accepts connections");
			expect(server.attemptId).toBe(startup.attemptId);
			expect(server.resources).toEqual([
				{
					label: "dashboard",
					resourceId: startup.resourceId,
					acquisition: { status: "passed", durationMs: startup.durationMs },
					release: { status: "passed", durationMs: shutdown.durationMs },
				},
			]);

			expect(history.title).toContain(
				"the dashboard history remembers a visit",
			);
			expect(history.attemptId).toBe(clearHistory.attemptId);
			expect(history.resources).toEqual([
				{
					label: "clear history",
					resourceId: clearHistory.resourceId,
					release: { status: "passed", durationMs: clearHistory.durationMs },
				},
			]);
			expect(JSON.stringify(events)).not.toContain("private-dashboard-token");
		},
	}),
);

test(
	"a missing shutdown leaves the startup time intact and the passing run incomplete",
	mint({
		setup: async ({ scope }) => {
			const { directory, file, events, startup } = await dashboardRun(scope);
			const withoutShutdown = events.filter(
				(event) => !("operation" in event && event.operation === "release"),
			);
			await writeFile(
				file,
				withoutShutdown.map((event) => JSON.stringify(event)).join("\n"),
			);
			return { directory, startup };
		},
		exercise: ({ directory }) => readRun(directory),
		verify: ({ failed, incomplete, attempts }, { startup }) => {
			expect(failed).toBe(false);
			expect(incomplete).toBe(true);
			expect(attempts[0]?.resources).toEqual([
				{
					resourceId: startup.resourceId,
					label: "dashboard",
					acquisition: { status: "passed", durationMs: startup.durationMs },
					release: { status: "unknown" },
				},
			]);
		},
	}),
);

test(
	"a recorded shutdown still has a cost when startup records are missing",
	mint({
		setup: () =>
			({
				kind: "resource.end",
				resourceId: 1,
				label: "dashboard",
				operation: "release",
				status: "passed",
				durationMs: 7,
			}) satisfies EventPayload,
		exercise: (shutdown) => summarizeRecording([shutdown]),
		verify: ({ resources, incomplete }, shutdown) => {
			expect(incomplete).toBe(true);
			expect(resources).toEqual([
				{
					resourceId: shutdown.resourceId,
					label: shutdown.label,
					acquisition: { status: "unknown" },
					release: { status: "passed", durationMs: shutdown.durationMs },
				},
			]);
		},
	}),
);

test(
	"a deferred cleanup with no end record has no measured duration",
	mint({
		setup: () =>
			({
				kind: "resource.start",
				resourceId: 1,
				label: "clear history",
				operation: "defer",
			}) satisfies EventPayload,
		exercise: (cleanup) => summarizeRecording([cleanup]),
		verify: ({ resources, incomplete }, cleanup) => {
			expect(incomplete).toBe(true);
			expect(resources).toEqual([
				{
					resourceId: cleanup.resourceId,
					label: cleanup.label,
					release: { status: "unknown" },
				},
			]);
		},
	}),
);
