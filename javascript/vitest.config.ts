import { configDefaults, defineConfig } from "vitest/config";

export default defineConfig({
	test: {
		...(process.env.TESTMINTS_REPORT === "true" && {
			reporters: ["default", "json"],
			outputFile: { json: "check-results/vitest-results.json" },
		}),
		expect: { requireAssertions: true },
		exclude: [...configDefaults.exclude, "test/**/*.spec.ts"],
	},
});
