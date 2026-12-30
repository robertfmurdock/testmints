import { resolve } from "node:path";

import { defineConfig } from "@playwright/test";

const outputDir =
	process.env.TESTMINTS_PLAYWRIGHT_OUTPUT ?? ".testmints-playwright-fixture";
export default defineConfig({
	testDir: ".",
	testMatch: [
		"playwright.primary.spec.ts",
		"playwright.markup.spec.ts",
		"journey.spec.ts",
	],
	retries: 1,
	reporter: [
		["json", { outputFile: resolve(outputDir, "native.json") }],
		["list"],
		["./playwright.reporter.ts", { outputDir }],
	],
	use: { browserName: "chromium", headless: true },
});
