import type { Reporter, TestCase } from "vitest/node";
import { type ReportingContext, RunRecording } from "./reporting.js";

export class TestmintsReporter implements Reporter {
	readonly #recording: RunRecording;
	constructor(context: ReportingContext) {
		this.#recording = new RunRecording(context);
	}

	onTestRunStart() {
		return this.#recording.start();
	}

	onTestRunEnd(
		...[, , reason]: Parameters<NonNullable<Reporter["onTestRunEnd"]>>
	) {
		return this.#recording.finish(reason);
	}

	async onTestCaseResult(
		testCase: Pick<TestCase, "id" | "fullName" | "result"> & {
			module: Pick<TestCase["module"], "relativeModuleId">;
		},
	): Promise<void> {
		const result = testCase.result();
		if (
			result.state !== "passed" &&
			result.state !== "failed" &&
			result.state !== "skipped"
		)
			return;
		try {
			await this.#recording.append({
				testId: testCase.id,
				title: `${testCase.module.relativeModuleId} > ${testCase.fullName}`,
				status: result.state,
				// Known limit: a result can carry several errors, but RunnerResultEvent stores one,
				// so errors after the first are dropped. Carrying all result errors would remove this.
				...(result.errors?.[0] === undefined
					? {}
					: { error: result.errors[0] }),
			});
		} catch (error) {
			this.#recording.markIncomplete();
			console.error(
				"Testmints reporting could not record a Vitest outcome.",
				error,
			);
		}
	}
}
