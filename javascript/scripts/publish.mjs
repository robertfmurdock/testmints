import { execFile, execFileSync } from "node:child_process";
import { createHash } from "node:crypto";
import { mkdtemp, readFile, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { isDeepStrictEqual, promisify } from "node:util";
import {
	publishAndConfirm,
	registry,
	registryMetadata,
} from "./npm-registry.mjs";
import { packageContents, packageName } from "./package-contents.mjs";

const exec = promisify(execFile);
const stableVersion = /^\d+\.\d+\.\d+$/;

async function registryState() {
	const metadata = await registryMetadata("", 30_000);
	const version = metadata["dist-tags"]?.latest;
	if (
		!stableVersion.test(version) ||
		!Object.hasOwn(metadata.versions, version)
	) {
		throw new Error(`npm latest points to an unknown version: ${version}`);
	}
	return { latest: version, versions: metadata.versions };
}

async function publishedContents(version) {
	const directory = await mkdtemp(join(tmpdir(), "testmints-baseline-"));
	try {
		const { stdout } = await exec("npm", [
			"pack",
			`${packageName}@${version}`,
			"--json",
			"--ignore-scripts",
			"--prefer-online",
			`--registry=${registry}`,
			"--pack-destination",
			directory,
		]);
		const [baseline] = JSON.parse(stdout);
		return await packageContents(join(directory, baseline.filename), version);
	} finally {
		await rm(directory, { recursive: true, force: true });
	}
}

async function differsFrom(current, baseline) {
	console.error(`Comparing with ${packageName}@${baseline}`);
	const previous = await publishedContents(baseline);
	const paths = new Set([...current.keys(), ...previous.keys()]);
	const changed = [...paths]
		.sort()
		.filter(
			(path) => !isDeepStrictEqual(current.get(path), previous.get(path)),
		);
	for (const path of changed) {
		console.error(`Changed package path: ${JSON.stringify(path)}`);
	}
	return changed.length > 0;
}

async function verifyPublished(current, version) {
	if (await differsFrom(current, version))
		throw new Error(`Conflicting npm version ${version}`);
	console.error(`Verified ${packageName}@${version} on npm.`);
}

async function shouldPublish(current, version) {
	const { latest, versions } = await registryState();
	if (version.localeCompare(latest, "en", { numeric: true }) < 0)
		throw new Error("Refusing to roll back npm latest");
	if (Object.hasOwn(versions, version)) {
		if (latest !== version)
			throw new Error("Published version exists but latest is behind");
		await verifyPublished(current, version);
		return false;
	}
	return differsFrom(current, latest);
}

async function publish(candidate, version) {
	const digest = createHash("sha512")
		.update(await readFile(candidate))
		.digest("base64");
	return publishAndConfirm(version, `sha512-${digest}`, () => {
		execFileSync(
			"npm",
			[
				"publish",
				candidate,
				"--access",
				"public",
				"--provenance",
				"--ignore-scripts",
				`--registry=${registry}`,
			],
			{ stdio: "inherit" },
		);
	});
}

async function distribute(version, localCandidate) {
	const tag = `refs/tags/${version}`;
	await exec("git", ["fetch", "origin", tag]);
	const { stdout } = await exec("git", ["rev-parse", "FETCH_HEAD^{commit}"]);
	const commit = stdout.trim();
	await exec("git", ["merge-base", "--is-ancestor", commit, "origin/master"]);
	if (localCandidate) {
		const head = await exec("git", ["rev-parse", "HEAD"]);
		if (commit !== head.stdout.trim())
			throw new Error(`Release tag ${version} does not match the checkout`);
	}

	const release = await exec("gh", [
		"release",
		"view",
		version,
		"--json",
		"isDraft,assets",
	]);
	const { isDraft, assets } = JSON.parse(release.stdout);
	const name = `continuous-excellence-testmints-js-${version}.tgz`;
	const asset = assets.find((entry) => entry.name === name);
	if (isDraft !== false || !asset?.digest)
		throw new Error(`Missing published npm asset for ${version}`);

	const directory = localCandidate
		? undefined
		: await mkdtemp(join(tmpdir(), "testmints-release-"));
	try {
		if (directory)
			await exec("gh", [
				"release",
				"download",
				version,
				"--pattern",
				name,
				"--dir",
				directory,
			]);
		const candidate = localCandidate ?? join(directory, name);
		const digest = createHash("sha256")
			.update(await readFile(candidate))
			.digest("hex");
		if (asset.digest !== `sha256:${digest}`)
			throw new Error(`Candidate differs from GitHub release ${version}`);

		for (const key of [
			"GH_TOKEN",
			"GITHUB_TOKEN",
			"SONATYPE_USERNAME",
			"SONATYPE_PASSWORD",
			"ORG_GRADLE_PROJECT_signingKey",
			"ORG_GRADLE_PROJECT_signingPassword",
		])
			delete process.env[key];
		const current = await packageContents(candidate, version);
		if (await shouldPublish(current, version))
			await publish(candidate, version);
		else console.log("Package contents match npm latest. Skipping upload.");
	} finally {
		if (directory) await rm(directory, { recursive: true, force: true });
	}
}

const version = process.env.RELEASE_VERSION;
if (!stableVersion.test(version))
	throw new Error("Expected stable RELEASE_VERSION");
await distribute(version, process.argv[2]);
