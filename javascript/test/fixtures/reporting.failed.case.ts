import { open, writeFile } from "node:fs/promises";
import { join } from "node:path";
import { expect, test } from "vitest";
import { mint } from "../../src/vitest.js";
import { temporaryDirectory } from "../temporary-directory.js";

// Deliberately serve another member's report so inspection must retain both names.
test(
	"the downloaded report belongs to the requested member",
	mint({
		setup: async ({ scope }) => {
			const directory = await temporaryDirectory(scope, "downloads");
			const path = join(directory, "member.txt");
			await writeFile(path, "Member: Grace");
			return { path, expectedText: "Member: Ada" };
		},
		exercise: ({ path }, { scope }) =>
			scope.using(
				"member report",
				() => open(path, "r"),
				(file) => file.close(),
			),
		verify: async (file, { expectedText }) =>
			expect(await file.readFile("utf8")).toBe(expectedText),
	}),
);
