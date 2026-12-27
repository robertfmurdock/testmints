import { mkdtemp, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import { resolve } from "node:path";
import type { ResourceScope } from "../src/index.js";

export function temporaryDirectory(scope: ResourceScope, name: string) {
	return scope.using(
		name,
		() => mkdtemp(resolve(tmpdir(), "testmints-")),
		(directory) => rm(directory, { recursive: true, force: true }),
	);
}
