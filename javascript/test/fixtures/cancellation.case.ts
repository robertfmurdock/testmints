import { once } from "node:events";
import { writeFile } from "node:fs/promises";
import { resolve } from "node:path";
import { afterAll, test } from "vitest";
import { createMint } from "../../src/vitest.js";
import { captureOutcome } from "../capture-outcome.js";

const actions: string[] = [];
const chartMint = createMint({ shared: () => "Misty Isle" });
const exportMap = chartMint({
	setup: async (map, { signal, scope }) => {
		scope.defer("map", () => actions.push("closed"));
		// Let Vitest's own timeout cancel the test while the map opens.
		if (!signal.aborted) await once(signal, "abort");
		actions.push("opened");
		return map;
	},
	exercise: (map) => actions.push(`exported ${map}`),
	verify: () => actions.push("verified"),
});

// A timeout ends Vitest's wait before the executor has finished cleanup.
let finished: Promise<unknown>;
test("export Misty Isle", { timeout: 250 }, (context) => {
	finished = Promise.resolve(exportMap(context));
	return finished;
});
afterAll(async () => {
	const result = await captureOutcome(() => finished);
	const output = process.env.TESTMINTS_VITEST_OUTPUT;
	if (!output) throw new Error("Supply a directory for the map log.");
	await writeFile(
		resolve(output, "actions.json"),
		JSON.stringify({ actions, execution: result.ok ? "passed" : "failed" }),
	);
});
