import { expect, test } from "@playwright/test";
import { createMint } from "../src/playwright.js";

export interface MarkupTest {
	title: string;
	setup: "passes" | "fails once";
}

const pages: MarkupTest[] = JSON.parse(process.env.MARKUP_TESTS ?? "[]");
let preparations = 0;
const sharedMarkupMint = createMint({
	shared: () => `<main>Welcome ${++preparations}</main>`,
});

for (const { title, setup } of pages) {
	test(title, () =>
		sharedMarkupMint({
			setup: (markup) => {
				if (setup === "fails once" && test.info().retry === 0)
					throw new Error("Page unavailable");
				return markup;
			},
			exercise: (markup) => markup,
			verify: (markup) => {
				expect(markup).toBe("<main>Welcome 1</main>");
				expect(preparations).toBe(1);
			},
		}),
	);
}
