import { defineConfig } from "@playwright/test";

export default defineConfig({
	reporter: [
		["list"],
		["@continuous-excellence/testmints-js/playwright/reporter"],
	],
});
