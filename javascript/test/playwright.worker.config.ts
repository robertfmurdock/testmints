import { defineConfig } from "@playwright/test";

export default defineConfig({
	testDir: ".",
	testMatch: "playwright.worker.spec.ts",
	workers: 1,
	reporter: [
		["list"],
		[
			"./playwright.reporter.ts",
			{ outputDir: process.env.TESTMINTS_PLAYWRIGHT_OUTPUT },
		],
	],
});
