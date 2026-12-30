import assert from "node:assert/strict";
import { after, before, describe, test } from "node:test";
import {
	executeDefinition,
	validateDefinition,
} from "@continuous-excellence/testmints-js";
import { chromium } from "playwright";

function runMint(t, definition) {
	const execution = executeDefinition(validateDefinition(definition), {
		signal: t.signal,
		cancellation: "respect-runner",
		sink: {
			emit(event) {
				if (event.kind === "phase.end") {
					t.diagnostic(
						`${event.phase} ${event.status} (${event.durationMs.toFixed(1)} ms)`,
					);
				}
			},
		},
	});
	// Node can start after hooks on cancellation while the mint still owns a page.
	t.after(() => {
		if (t.signal.aborted) return execution;
	});
	return execution;
}

describe("treasure charts", { concurrency: true }, () => {
	const chart =
		"<svg><g transform='translate(0 20)'><text>Fish &#38; Chips Island</text></g></svg>";
	let browser;
	before(async () => {
		browser = await chromium.launch();
	});
	after(() => browser?.close());

	test("the chart decodes the ampersand in Fish & Chips Island", async (t) => {
		const page = await browser.newPage();
		t.after(() => page.close());
		await page.setContent(chart);
		assert.equal(
			await page.locator("svg text").textContent(),
			"Fish & Chips Island",
		);
	});

	test("export escapes the ampersand in Fish & Chips Island", (t) =>
		runMint(t, {
			setup: async ({ scope }) => {
				const page = await scope.using(
					"chart",
					() => browser.newPage(),
					(page) => page.close(),
				);
				await page.setContent(chart);
				return page;
			},
			exercise: (page) =>
				page
					.locator("svg")
					.evaluate((svg) => new XMLSerializer().serializeToString(svg)),
			verify: (xml) =>
				assert.match(xml, /<text>Fish &amp; Chips Island<\/text>/),
		}));
});
