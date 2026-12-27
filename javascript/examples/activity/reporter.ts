import { writeFileSync } from "node:fs";
import { join } from "node:path";
import type { TestCase, TestResult } from "@playwright/test/reporter";
import { TestmintsPlaywrightReporter } from "../../src/playwright.js";

export default class ActivityReporter extends TestmintsPlaywrightReporter {
	override onTestEnd(testCase: TestCase, result: TestResult) {
		const directory = process.env.TESTMINTS_PLAYWRIGHT_RUN;
		const recording = super.onTestEnd(testCase, result);
		if (!directory) return recording;
		const body = result.attachments.find(
			(a) => a.name === "testmints-dashboard-activity",
		)?.body;
		try {
			writeFileSync(
				join(
					directory,
					`${encodeURIComponent(testCase.id)}-${result.retry}.json`,
				),
				JSON.stringify({
					status: result.status,
					samples: body && JSON.parse(body.toString()),
				}),
			);
		} catch {
			console.warn("Activity report unavailable");
		}
		return recording;
	}
}
