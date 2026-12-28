import { defineConfig } from "@playwright/test";

export default defineConfig({
	testMatch: "*.pw.ts",
	fullyParallel: true,
	workers: 2,
	reporter: [
		["list"],
		["./reporter.ts", { outputDir: process.env.ACTIVITY_ROOT ?? ".testmints" }],
	],
});
