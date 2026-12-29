import { packageName } from "./package-contents.mjs";

export const registry = "https://registry.npmjs.org";

export async function registryMetadata(path, timeout) {
	const response = await fetch(
		`${registry}/${encodeURIComponent(packageName)}${path}`,
		{ signal: AbortSignal.timeout(timeout), cache: "no-cache" },
	);
	if (!response.ok) {
		throw new Error(`npm registry lookup failed with HTTP ${response.status}`);
	}
	return response.json();
}

export async function publishAndConfirm(version, integrity, upload) {
	await upload();
	// Registry replicas may lag an accepted upload. Retry reads only.
	const deadline = performance.now() + 15 * 60_000;
	let interval = 5000;
	while (performance.now() < deadline) {
		const remaining = Math.ceil(deadline - performance.now());
		const latest = await registryMetadata(
			"/latest",
			Math.min(10_000, remaining),
		).catch((error) => {
			console.error(error.message);
		});
		if (performance.now() >= deadline) break;
		if (latest?.version === version) {
			if (latest.name !== packageName || latest.dist?.integrity !== integrity)
				throw new Error(`Conflicting npm version ${version}`);
			console.log(`Verified ${packageName}@${version} on npm.`);
			return;
		}
		// Return to the initial cadence for the last few reads.
		const left = deadline - performance.now();
		const wait = Math.min(left <= 15_000 ? 5000 : interval, left);
		if (wait <= 0) break;
		console.log(
			`Waiting ${wait / 1000}s for ${packageName}@${version} (latest: ${latest?.version ?? "unavailable"}).`,
		);
		await new Promise((resolve) => setTimeout(resolve, wait));
		interval = Math.min(interval + 5000, 15_000);
	}
	throw new Error(
		`Could not confirm ${packageName}@${version} on npm within 15 minutes`,
	);
}
