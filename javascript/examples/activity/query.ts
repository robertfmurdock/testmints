import { readFile } from "node:fs/promises";
import { join } from "node:path";
import type { SavedRun } from "../../src/node.js";
import type { Samples } from "./fixture.js";

async function activity(
	directory: string,
	id: string,
): Promise<{ status?: string; samples?: Samples }> {
	try {
		return (
			JSON.parse(
				await readFile(
					join(directory, `${encodeURIComponent(id)}.json`),
					"utf8",
				),
			) ?? {}
		);
	} catch {
		return {};
	}
}

export async function report(directory: string, run: SavedRun) {
	return Promise.all(
		run.attempts.map(async ({ title, attemptId, phases, status }) => {
			const sidecar = await activity(directory, attemptId);
			const interrupted =
				sidecar.status === "interrupted" || sidecar.status === "timedOut";
			return {
				title,
				attemptId,
				units: {
					requestStarts: "requests",
					boardUpdates: "renders",
					durationMs: "ms",
				},
				status: interrupted ? "interrupted" : status,
				phases: phases.map(({ phase, status, durationMs }) => {
					const counts = sidecar.samples?.[phase];
					const absent = status === "skipped" ? "skipped" : "missing";
					return {
						phase,
						status,
						durationMs,
						requestStarts: counts?.requestStarts ?? absent,
						boardUpdates: counts?.boardUpdates ?? absent,
					};
				}),
			};
		}),
	);
}
