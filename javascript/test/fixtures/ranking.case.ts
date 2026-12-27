import { expect, test, vi } from "vitest";
import { mint } from "../../src/vitest.js";

test.describe("receipt downloads", () => {
	const download = vi
		.fn(async (text: string) => new Response(text).text())
		.mockRejectedValueOnce(new Error("Receipt temporarily unavailable"));

	test(
		"downloads a receipt",
		{ retry: 1 },
		mint({
			setup: () => "Receipt #42",
			exercise: (text) => download(text),
			verify: (body, text) => expect(body).toBe(text),
		}),
	);
});

test(
	"exports an invoice",
	mint({
		setup: () => ({ number: 42 }),
		exercise: (invoice) => JSON.stringify(invoice),
		verify: (json, invoice) => expect(JSON.parse(json)).toEqual(invoice),
	}),
);
