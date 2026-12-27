import { resolve } from "node:path";
import { defineConfig } from "@playwright/test";

const outputDir =
	process.env.TESTMINTS_PLAYWRIGHT_OUTPUT ??
	".testmints-playwright-failed-fixture";

export default defineConfig({
	testDir: ".",
	testMatch: ["playwright.failed.spec.ts", "playwright.profile.spec.ts"],
	reporter: [
		["json", { outputFile: resolve(outputDir, "native.json") }],
		["list"],
		["./playwright.reporter.ts", { outputDir }],
	],
});
