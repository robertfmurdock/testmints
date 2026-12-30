import { execFile } from "node:child_process";
import { copyFile, symlink } from "node:fs/promises";
import { resolve } from "node:path";
import { promisify } from "node:util";
import { expect, test } from "vitest";
import { mint } from "../src/vitest.js";
import { installExamplePackage } from "./example-scripts.js";

test(
	"Node reports both chart tests and the phases of the export",
	mint({
		setup: async ({ scope }) => {
			const consumer = await installExamplePackage(scope);
			await symlink(
				resolve("node_modules/playwright"),
				resolve(consumer, "node_modules/playwright"),
				"junction",
			);
			await copyFile(
				"examples/node-test/charts.mjs",
				resolve(consumer, "charts.mjs"),
			);
			return consumer;
		},
		exercise: (consumer) =>
			promisify(execFile)(
				process.execPath,
				["--test", "--test-reporter=tap", "charts.mjs"],
				{ cwd: consumer },
			),
		verify: ({ stdout }) => {
			expect(stdout).toMatch(/^# pass 2$/m);
			expect(stdout).toMatch(/^\s*ok \d+ - the chart decodes the ampersand/m);
			const [, exportReport] = stdout.split(
				/^\s*ok \d+ - export escapes the ampersand/m,
			);
			expect(
				exportReport?.match(/(?:setup|exercise|verify|teardown) passed/g),
			).toEqual([
				"setup passed",
				"exercise passed",
				"verify passed",
				"teardown passed",
			]);
		},
	}),
	20_000,
);
