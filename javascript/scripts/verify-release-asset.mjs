import { execFile } from "node:child_process";
import { createHash } from "node:crypto";
import { mkdir, mkdtemp, readFile, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { promisify } from "node:util";

const exec = promisify(execFile);

async function verifyAsset(version, output, localCandidate) {
	const tag = `refs/tags/${version}`;
	await exec("git", ["fetch", "--no-tags", "origin", tag]);
	const { stdout } = await exec("git", ["rev-parse", "FETCH_HEAD^{commit}"]);
	const commit = stdout.trim();
	const localTag = await exec("git", [
		"rev-parse",
		"--verify",
		`${tag}^{commit}`,
	]);
	if (commit !== localTag.stdout.trim())
		throw new Error(`Remote tag ${version} differs from the local release tag`);
	if (!localCandidate && commit !== process.env.RELEASE_SHA)
		throw new Error(`Remote tag ${version} differs from the recovery commit`);
	try {
		await exec("git", ["merge-base", "--is-ancestor", commit, "origin/master"]);
	} catch (cause) {
		throw new Error(`Release tag ${version} is not on origin/master`, {
			cause,
		});
	}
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
		"tagName,isDraft,isPrerelease,isImmutable,assets",
	]);
	const { tagName, isDraft, isPrerelease, isImmutable, assets } = JSON.parse(
		release.stdout,
	);
	const name = `continuous-excellence-testmints-js-${version}.tgz`;
	const matches = assets.filter((entry) => entry.name === name);
	const [asset] = matches;
	if (
		tagName !== version ||
		isDraft !== false ||
		isPrerelease !== false ||
		isImmutable !== true ||
		matches.length !== 1 ||
		asset?.state !== "uploaded" ||
		!/^sha256:[0-9a-f]{64}$/.test(asset.digest)
	)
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
		const bytes = await readFile(candidate);
		const digest = createHash("sha256").update(bytes).digest("hex");
		if (asset.digest !== `sha256:${digest}`)
			throw new Error(`Candidate differs from GitHub release ${version}`);
		await mkdir(output, { recursive: true });
		await writeFile(join(output, "approved.tgz"), bytes);
		await writeFile(
			join(output, "approved.sha256"),
			`${asset.digest.slice(7)}\n`,
		);
	} finally {
		if (directory) await rm(directory, { recursive: true, force: true });
	}
}

const version = process.env.RELEASE_VERSION;
const [output, localCandidate] = process.argv.slice(2);
if (!output) throw new Error("Expected approval directory");
await Promise.all([
	rm(join(output, "approved.tgz"), { force: true }),
	rm(join(output, "approved.sha256"), { force: true }),
]);
if (!/^\d+\.\d+\.\d+$/.test(version))
	throw new Error("Expected stable RELEASE_VERSION");
await verifyAsset(version, output, localCandidate);
