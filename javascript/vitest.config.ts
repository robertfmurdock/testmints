import { configDefaults, defineConfig } from "vitest/config";

export default defineConfig({
	test: {
		expect: { requireAssertions: true },
		exclude: [...configDefaults.exclude, "test/**/*.spec.ts"],
	},
});
