import {
	type AttemptResource,
	summarizeRecording,
} from "./attempt-recording.js";
import type { PhaseEndedEvent, PhaseStatus, TestmintEvent } from "./core.js";
import type { RunnerResultEvent } from "./reporting.js";

interface History {
	testId: string;
	attemptId: string;
	title: string;
	events: TestmintEvent[];
	results: RunnerResultEvent[];
}

export type SharedPreparation = Pick<
	Extract<TestmintEvent, { kind: "shared.prepare" }>,
	"preparationId" | "producerId" | "status" | "durationMs"
> & { resources: (AttemptResource & { releaseSeq?: number })[] };

export interface RunAttempt extends History {
	producerId: string | undefined;
	status: PhaseStatus | "incomplete";
	phases: PhaseEndedEvent[];
	resources: AttemptResource[];
	sharedUses: Extract<TestmintEvent, { kind: "shared.use" }>[];
}

type RunEvent = TestmintEvent | RunnerResultEvent;

/** Group decoded events by attempt and match each shared use with its producer's preparation. */
export async function summarizeRun(
	events: Iterable<RunEvent> | AsyncIterable<RunEvent>,
	diagnostics: string[] = [],
) {
	const preparations = new Map<string, SharedPreparation>();
	const sharedResources = new Map<string, TestmintEvent[]>();
	const histories = new Map<string, History>();
	const testResults: RunnerResultEvent[] = [];
	for await (const event of events) {
		if (
			(event.kind === "resource.start" || event.kind === "resource.end") &&
			event.preparationId !== undefined
		) {
			const operations = sharedResources.get(event.preparationId) ?? [];
			operations.push(event);
			sharedResources.set(event.preparationId, operations);
			continue;
		}
		if (event.kind === "shared.prepare") {
			const { preparationId, producerId, status, durationMs } = event;
			if (preparations.has(preparationId))
				diagnostics.push(`Duplicate shared preparation ${preparationId}`);
			preparations.set(preparationId, {
				preparationId,
				producerId,
				resources: [],
				status,
				durationMs,
			});
			continue;
		}
		const { testId, attemptId, title } = event;
		if (attemptId === undefined) {
			if (event.kind === "runner.result") testResults.push(event);
			continue;
		}

		const key = JSON.stringify([testId, attemptId]);
		let history = histories.get(key);
		if (!history) {
			history = { testId, attemptId, title, events: [], results: [] };
			histories.set(key, history);
		}
		if (event.kind === "runner.result") history.results.push(event);
		else history.events.push(event);
	}
	for (const [id, operations] of sharedResources) {
		const preparation = preparations.get(id);
		if (
			!preparation ||
			operations.some((event) => event.producerId !== preparation.producerId)
		) {
			diagnostics.push(
				`Missing matching shared preparation ${id} for resources`,
			);
			continue;
		}
		operations.sort((a, b) => a.seq - b.seq);
		const { resources, incomplete } = summarizeRecording(operations);
		if (incomplete)
			diagnostics.push(`Incomplete resources for shared preparation ${id}`);
		const releases = new Map<number, number>();
		for (const event of operations) {
			if (event.kind === "resource.end" && event.operation !== "acquire")
				releases.set(event.resourceId, event.seq);
		}
		preparation.resources = resources.map((resource) => {
			const releaseSeq = releases.get(resource.resourceId);
			return releaseSeq === undefined ? resource : { ...resource, releaseSeq };
		});
	}
	const attempts = Array.from(histories.values(), (history) =>
		summarize(history, diagnostics),
	);
	for (const attempt of attempts) {
		for (const use of attempt.sharedUses) {
			if (preparations.get(use.preparationId)?.producerId !== use.producerId)
				diagnostics.push(
					`Missing shared preparation ${use.preparationId} on producer ${use.producerId} for attempt ${attempt.attemptId}`,
				);
		}
		if (attempt.status === "incomplete")
			diagnostics.push(
				`Incomplete attempt ${attempt.attemptId} for ${attempt.testId}`,
			);
	}
	return {
		attempts,
		preparations: [...preparations.values()],
		testResults,
		diagnostics,
	};
}

function summarize(history: History, diagnostics: string[]): RunAttempt {
	const { events, results } = history;
	events.sort((a, b) => a.seq - b.seq);
	const { resources, incomplete } = summarizeRecording(events);
	if (incomplete)
		diagnostics.push(
			`Incomplete recording for attempt ${history.attemptId} of ${history.testId}`,
		);
	const first = events[0];
	const last = events.at(-1);
	const phases = events.filter((event) => event.kind === "phase.end");
	let status: RunAttempt["status"] = results[0]?.status ?? "incomplete";
	if (first) {
		status =
			first.kind === "attempt.start" && last?.kind === "attempt.end"
				? last.status
				: "incomplete";
	}
	if (
		status !== "incomplete" &&
		results.some((result) => result.status === "failed")
	)
		status = "failed";
	return {
		...history,
		producerId: first?.producerId,
		phases,
		resources,
		sharedUses: events.filter((event) => event.kind === "shared.use"),
		status,
	};
}
