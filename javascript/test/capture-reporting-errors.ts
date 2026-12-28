import { vi } from "vitest";
import type { ResourceScope } from "../src/index.js";

export function captureReportingErrors(scope: ResourceScope) {
	const reportingError = vi
		.spyOn(console, "error")
		.mockImplementation(() => undefined);
	scope.defer("restore console error", () => reportingError.mockRestore());
	return reportingError;
}
