import { configDefaults, defineConfig } from "vitest/config";

export default defineConfig({
	test: {
		...(process.env.TESTMINTS_REPORT === "true" && {
			reporters: ["default", "json", "junit"],
			outputFile: {
				json: "check-results/vitest-results.json",
				junit: "check-results/vitest.junit.xml",
			},
		}),
		expect: { requireAssertions: true },
		exclude: [...configDefaults.exclude, "test/**/*.spec.ts"],
	},
});
