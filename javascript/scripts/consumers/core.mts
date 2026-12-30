import assert from "node:assert/strict";
import {
	executeDefinition,
	validateDefinition,
} from "@continuous-excellence/testmints-js";
import { readRun } from "@continuous-excellence/testmints-js/node";

assert.equal(typeof readRun, "function");

const calls: string[] = [];
await executeDefinition(
	validateDefinition({
		setup: async ({ scope }) => {
			const input = await scope.using(
				"consumer resource",
				() => 21,
				() => {
					calls.push("release");
				},
			);
			calls.push("setup");
			return input;
		},
		exercise: (input) => {
			calls.push("exercise");
			return input * 2;
		},
		verify: (output) => {
			assert.equal(output, 42);
			calls.push("verify");
		},
		teardown: () => {
			calls.push("teardown");
		},
	}),
);
assert.deepEqual(calls, ["setup", "exercise", "verify", "teardown", "release"]);
