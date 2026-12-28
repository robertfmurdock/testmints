import { createHash } from "node:crypto";
import { readFile } from "node:fs/promises";
import { buffer } from "node:stream/consumers";
import { promisify } from "node:util";
import { gunzip } from "node:zlib";
import tar from "tar-stream";

const decompress = promisify(gunzip);

export const packageName = "@continuous-excellence/testmints-js";
const tarBlockSize = 512;

export async function packageContents(path, expectedVersion) {
	const archive = await decompress(await readFile(path));
	const entries = tar.extract();
	entries.end(archive);

	// Archive order, compression, timestamps, ownership, directories and mode
	// bits other than executable bits do not enter the comparison.
	const contents = new Map();
	const seen = new Set();
	let endOfEntries = 0;
	for await (const entry of entries) {
		const { name, type, mode, size } = entry.header;
		endOfEntries =
			entry.offset + tarBlockSize * (1 + Math.ceil(size / tarBlockSize));
		const parts = name.replace(/\/$/, "").split("/");
		const archivePath = parts.join("/");
		if (
			parts[0] !== "package" ||
			parts.some((part) => part === "" || part === "." || part === "..")
		) {
			throw new Error(`Invalid package path: ${JSON.stringify(name)}`);
		}
		if (seen.has(archivePath)) {
			throw new Error(`Duplicate archive entry: ${JSON.stringify(name)}`);
		}
		seen.add(archivePath);
		if (type === "directory") continue;
		if (type !== "file" || parts.length < 2 || name.endsWith("/")) {
			throw new Error(`Unsupported archive entry: ${JSON.stringify(name)}`);
		}

		const relativePath = parts.slice(1).join("/");
		let contentsToCompare = await buffer(entry);
		if (relativePath === "package.json") {
			// Ignore the generated release version and development-only dependencies.
			const manifest = JSON.parse(contentsToCompare.toString("utf8"));
			if (
				manifest?.version !== expectedVersion ||
				manifest.name !== packageName
			) {
				throw new Error("Unexpected package name or version");
			}
			delete manifest.version;
			delete manifest.devDependencies;
			contentsToCompare = JSON.stringify(manifest, (_, value) =>
				value && typeof value === "object" && !Array.isArray(value)
					? Object.fromEntries(
							Object.keys(value)
								.sort()
								.map((key) => [key, value[key]]),
						)
					: value,
			);
		}
		contents.set(relativePath, {
			sha256: createHash("sha256").update(contentsToCompare).digest("hex"),
			executableBits: mode & 0o111,
		});
	}
	const terminator = archive.subarray(endOfEntries);
	if (terminator.length < 2 * tarBlockSize || terminator.some(Boolean)) {
		throw new Error("Invalid tar archive terminator");
	}
	if (!contents.has("package.json")) {
		throw new Error("Archive is missing package.json");
	}
	return contents;
}
