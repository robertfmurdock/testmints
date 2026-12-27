import { test as base, type Page } from "@playwright/test";
import {
	type Awaitable,
	type PhaseName,
	type TestmintDefinition,
	validateDefinition,
} from "../../src/index.js";
import { mint } from "../../src/playwright.js";

export type Samples = Partial<
	Record<
		PhaseName,
		{
			requestStarts: number;
			boardUpdates: number | null;
		}
	>
>;

type ReadUpdates = (
	page: Page,
	phase: PhaseName,
	edge: "before" | "after",
) => Promise<number>;

export function readBoard(page: Page) {
	return page.evaluate(() =>
		Number(document.body.dataset.updates?.trim() || undefined),
	);
}

async function snapshot(read: () => Promise<number>) {
	let timer: NodeJS.Timeout | undefined;
	try {
		const count = await Promise.race([
			new Promise<null>((resolve) => {
				timer = setTimeout(resolve, 250, null);
			}),
			read(),
		]);
		return count !== null && Number.isSafeInteger(count) && count >= 0
			? count
			: null;
	} catch {
		return null;
	} finally {
		clearTimeout(timer);
	}
}

export const test = base.extend<{
	mint: typeof mint;
	readUpdates: ReadUpdates;
}>({
	readUpdates: async ({ page }, use) => {
		await use(() => readBoard(page));
	},
	mint: async ({ page, readUpdates }, use, info) => {
		if (process.env.ACTIVITY === "off") return use(mint);
		const samples: Samples = {};
		async function observe<T>(phase: PhaseName, action: () => Awaitable<T>) {
			const before = await snapshot(() => readUpdates(page, phase, "before"));
			let requestStarts = 0;
			const count = () => {
				requestStarts++;
			};
			page.on("request", count);
			try {
				return await action();
			} finally {
				page.off("request", count);
				const after = await snapshot(() => readUpdates(page, phase, "after"));
				const boardUpdates =
					before !== null && after !== null && after >= before
						? after - before
						: null;
				samples[phase] = { requestStarts, boardUpdates };
			}
		}

		await use(<I, O>(candidate: TestmintDefinition<I, O>) => {
			const definition = validateDefinition(candidate);
			return mint({
				setup: (tools) => observe("setup", () => definition.setup(tools)),
				exercise: (input, tools) =>
					observe("exercise", () => definition.exercise(input, tools)),
				verify: (output, input, tools) =>
					observe("verify", () => definition.verify(output, input, tools)),
				teardown: (input, tools) =>
					observe("teardown", () => definition.teardown?.(input, tools)),
			});
		});
		await info
			.attach("testmints-dashboard-activity", {
				body: JSON.stringify(samples),
				contentType: "application/json",
			})
			.catch(() => console.warn("Activity samples unavailable"));
	},
});
