import { stripVTControlCharacters } from "node:util";
import { vi } from "vitest";
import { inspect } from "../src/cli.js";

// Keep each diagnostic with its heading. Ignore column widths, colors and elapsed time.
function reportSections(lines: string[]) {
	const sections: string[] = [];
	for (const line of lines) {
		const text = stripVTControlCharacters(line)
			.trim()
			.replace(/\s+/g, " ")
			.replace(/ \d+ ms /, " ");
		if (text.includes("[attempt ") || text.includes("[test ")) {
			sections.push(text);
		} else if (sections.length && !text.startsWith("Runner verdict:")) {
			sections[sections.length - 1] += `\n${text}`;
		}
	}
	return sections;
}

export async function captureInspector(directory: string) {
	const output = vi.spyOn(console, "log").mockImplementation(() => undefined);
	const errors = vi.spyOn(console, "error").mockImplementation(() => undefined);
	try {
		const exitCode = await inspect(directory);
		const lines = output.mock.calls.flat();
		const sections = reportSections(lines);
		const attempts = sections.filter((section) =>
			section.includes("[attempt "),
		);
		return {
			exitCode,
			lines: lines.join("\n"),
			warnings: errors.mock.calls.flat().join("\n"),
			attempts,
			tests: sections.filter((section) => !section.includes("[attempt ")),
		};
	} finally {
		output.mockRestore();
		errors.mockRestore();
	}
}
