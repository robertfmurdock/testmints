import { appendFile } from "node:fs/promises";
import { expect, test } from "@playwright/test";
import { mint } from "../src/playwright.js";

for (const scenario of ["timeout", "interruption"]) {
	test(`a hanging exercise preserves the runner ${scenario}`, () => {
		test.setTimeout(scenario === "timeout" ? 500 : 30_000);
		const record = (message: string) =>
			appendFile(process.env.TESTMINTS_LIFECYCLE_FILE ?? "", `${message}\n`);
		return mint({
			setup: async ({ scope }) => {
				await scope.using(
					"temporary resource",
					async () => {
						await record("acquired");
						return "resource";
					},
					() => record("released"),
				);
			},
			exercise: async () => {
				await record("exercise");
				console.log("TESTMINTS_HANGING_EXERCISE");
				await new Promise<void>(() => {});
			},
			verify: () => record("verify"),
			teardown: () => record("teardown"),
		});
	});
}

test("downloads the invoice", () => {
	const { retry, repeatEachIndex } = test.info();
	const hangs = repeatEachIndex === 0 && retry === 0;
	if (hangs) test.setTimeout(500);
	return mint({
		setup: () => new Response("Invoice #42"),
		exercise: (response) =>
			hangs ? new Promise<string>(() => {}) : response.text(),
		verify: (text) => expect(text).toContain("Invoice #42"),
	});
});

test.describe("invoice cleanup", () => {
	test.afterEach(() => {
		if (test.info().retry === 0) throw new Error("invoice cleanup failed");
	});

	test("verifies the invoice", () =>
		mint({
			setup: () => 1200,
			exercise: (cents) => cents / 100,
			verify: (total) => expect(total).toBe(12),
		}));
});

test("exports an invoice", () =>
	mint({
		setup: () => ({ number: 42 }),
		exercise: (invoice) => JSON.stringify(invoice),
		verify: (json, invoice) => expect(JSON.parse(json)).toEqual(invoice),
	}));

test("adds a late fee", () =>
	mint({
		setup: () => 1200,
		exercise: (cents) => cents,
		verify: (total) => expect(total).toBe(1250),
	}));
