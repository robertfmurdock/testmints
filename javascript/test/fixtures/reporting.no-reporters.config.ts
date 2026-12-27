import { defineConfig } from "vitest/config";

import { testmintsVitest } from "../../src/vitest.js";

export default defineConfig({
	test: {
		include: ["test/fixtures/reporting.case.ts"],
		reporters: [],
	},
	plugins: [
		testmintsVitest({
			outputDir: process.env.TESTMINTS_VITEST_OUTPUT ?? ".testmints-fixture",
		}),
	],
});
