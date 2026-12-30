import "vitest";

import type { ExecuteOptions } from "./core.js";
import type { ReportingContext } from "./reporting.js";

declare module "vitest" {
	interface ProvidedContext {
		testmints?: ReportingContext;
		testmintsCancellation?: ExecuteOptions["cancellation"];
	}
}
