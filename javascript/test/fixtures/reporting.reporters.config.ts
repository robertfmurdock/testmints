import { defineConfig } from "vitest/config";
import type { Reporter } from "vitest/node";

import { testmintsVitest } from "../../src/vitest.js";

const firstReporter: Reporter = {
	onTestRunEnd() {
		console.log("first configured reporter ran");
	},
};

const secondReporter: Reporter = {
	onTestRunEnd() {
		console.log("second configured reporter ran");
	},
};

export default defineConfig({
	test: {
		include: ["test/fixtures/reporting.case.ts"],
		reporters: [firstReporter, secondReporter],
	},
	plugins: [
		testmintsVitest({
			outputDir: process.env.TESTMINTS_VITEST_OUTPUT ?? ".testmints-fixture",
		}),
	],
});
