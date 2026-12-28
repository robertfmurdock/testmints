import { defineConfig } from "vitest/config";

import { testmintsVitest } from "../../src/vitest.js";

export default defineConfig({
	test: {
		include: [
			"test/fixtures/reporting.case.ts",
			"test/fixtures/dashboard.case.ts",
			"test/fixtures/shared-login.case.ts",
			"test/fixtures/ranking.case.ts",
			"test/fixtures/board-suite.case.ts",
			"test/fixtures/reporting.hook.case.ts",
			"test/fixtures/reporting.failed.case.ts",
			"test/fixtures/template-disposal.case.ts",
		],
	},
	plugins: [
		testmintsVitest({
			outputDir: process.env.TESTMINTS_VITEST_OUTPUT ?? ".testmints-fixture",
		}),
	],
});
