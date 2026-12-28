import { expect, test, vi } from "vitest";
import { mint } from "../../src/vitest.js";

export interface SuiteTest {
	title: string;
	behavior:
		| "passes"
		| "passes on retry"
		| "fails every attempt"
		| "is skipped"
		| "runs without mint";
}

// The comparison examples choose the tests, so each one shows what changed between runs.
const suite: SuiteTest[] = JSON.parse(process.env.BOARD_SUITE ?? "[]");

for (const { title, behavior } of suite) {
	const load = vi.fn(async () => "ready");
	const unavailable = new Error("Board unavailable");
	if (behavior === "passes on retry") load.mockRejectedValueOnce(unavailable);
	if (behavior === "fails every attempt") load.mockRejectedValue(unavailable);

	const definition = mint({
		setup: () => load,
		exercise: (load) => load(),
		verify: (board) => expect(board).toBe("ready"),
	});
	const plain = async () => expect(await load()).toBe("ready");

	test(
		title,
		{
			skip: behavior === "is skipped",
			retry: 1,
		},
		behavior === "runs without mint" ? plain : definition,
	);
}
