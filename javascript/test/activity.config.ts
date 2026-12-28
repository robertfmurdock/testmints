import { defineConfig } from "@playwright/test";

export default defineConfig({
	testMatch: "activity.spec.ts",
	timeout: 5000,
	reporter: [
		["list"],
		[
			"../examples/activity/reporter.ts",
			{ outputDir: process.env.ACTIVITY_ROOT },
		],
	],
});
