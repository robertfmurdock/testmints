import { expect, test } from "vitest";
import { executeDefinition, validateDefinition } from "../src/index.js";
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
