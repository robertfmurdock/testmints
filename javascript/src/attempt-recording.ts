import type { EventPayload } from "./core.js";

export type ResourceCost =
	| { status: "unknown"; durationMs?: never }
	| { status: "passed" | "failed"; durationMs: number };

export interface AttemptResource {
	resourceId: number;
	label: string;
	acquisition?: ResourceCost;
	release?: ResourceCost;
}

/** Read one attempt in producer sequence, including any surviving partial operations. */
export function summarizeRecording(events: readonly EventPayload[]) {
	const byId = new Map<number, AttemptResource>();
	for (const event of events) {
		if (event.kind !== "resource.start" && event.kind !== "resource.end")
			continue;
		const { resourceId, label, operation } = event;
		let resource = byId.get(resourceId);
		if (!resource) {
			resource = { resourceId, label };
			byId.set(resourceId, resource);
		}
		const cost: ResourceCost =
			event.kind === "resource.start"
				? { status: "unknown" }
				: { status: event.status, durationMs: event.durationMs };
		if (operation === "acquire") {
			resource.acquisition = cost;
			if (cost.status === "passed") resource.release = { status: "unknown" };
		} else {
			if (operation === "release")
				resource.acquisition ??= { status: "unknown" };
			resource.release = cost;
		}
	}
	const resources = [...byId.values()];
	const incomplete =
		events.some(
			(event) => event.kind === "attempt.end" && event.reportingFailed,
		) ||
		resources.some(
			(resource) =>
				resource.acquisition?.status === "unknown" ||
				resource.release?.status === "unknown",
		);
	return { resources, incomplete };
}
