import { defineConfig } from "vitest/config";
import { testmintsVitest } from "../../src/vitest.js";

export default defineConfig(({ mode }) => ({
	test: { include: ["test/fixtures/cancellation.case.ts"] },
	plugins: [
		testmintsVitest({
			...(mode === "default" ? {} : { cancellation: "respect-runner" }),
			reporting: mode === "record",
			outputDir: process.env.TESTMINTS_VITEST_OUTPUT ?? ".testmints-fixture",
		}),
	],
}));
