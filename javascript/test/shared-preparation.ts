import { assert, expect } from "vitest";
import type { RunAttempt, SavedRun, SharedPreparation } from "../src/node.js";

export function expectFreshPreparation(run: SavedRun, attempt: RunAttempt) {
	expect(attempt.sharedUses).toMatchObject([{ mode: "wait" }]);
	const preparation = run.preparations.find(
		(item) => item.preparationId === attempt.sharedUses[0]?.preparationId,
	);
	assert.isDefined(preparation, attempt.title);
	expect(preparation.status).toBe("passed");
	expect(preparation.producerId).toBe(attempt.producerId);
	return preparation;
}

export function expectReuse(
	attempt: RunAttempt,
	preparation: SharedPreparation,
) {
	expect(attempt.producerId).toBe(preparation.producerId);
	expect(attempt.sharedUses).toMatchObject([
		{
			mode: "reuse",
			preparationId: preparation.preparationId,
			waitMs: 0,
		},
	]);
}
