import { afterEach, expect, test } from "vitest";
import { mint } from "../../src/vitest.js";

afterEach(() => {
	throw new Error("could not close the invoice");
});

test(
	"verifies an invoice before closing it",
	mint({
		setup: () => 1200,
		exercise: (cents) => cents / 100,
		verify: (total) => expect(total).toBe(12),
	}),
);
