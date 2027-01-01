"""Check signed Maven files against a trusted Fingerprint 6 record and Portal snapshot."""
import argparse
import hashlib
import re
import subprocess
from concurrent.futures import ThreadPoolExecutor
from pathlib import Path
from tempfile import TemporaryDirectory
from xml.etree import ElementTree


def require(condition, message):
    if not condition:
        raise ValueError(message)


def digest(data):
    return hashlib.sha256(data).hexdigest()


def inventory(record):
    # A mixed release's comparison hashes are deliberately at the comparison
    # version. Only a uniform capture can supply the delivered hashes directly.
    header, body = record.read_bytes().split(b"\n", 1)
    require(header.decode() == f"selective-release-v1\t{digest(body)}", f"Invalid record {record}")
    plan, *sections = body.decode().rstrip("\n").split("\n\n")
    candidate, columns, *rows = plan.splitlines()
    require(columns.split("\t") == "coordinate version action reason build project publication".split(),
            f"Unexpected plan in {record}")
    assignments = {}
    for row in rows:
        coordinate, version, action, reason, *owner = row.split("\t")
        require(coordinate not in assignments and action in ("advance", "retain"), row)
        require(action != "advance" or version == candidate, row)
        assignments[coordinate] = (version, action, reason, owner)
    seen = set()
    files = {}
    for section in sections:
        build, manifest, *payloads = section.splitlines()
        schema, comparison, _, coverage = manifest.split("\t")
        require(payloads and schema == "publication-fingerprints-v1" and coverage == "complete", manifest)
        for row in payloads:
            source, project, publication, group, artifact, original, extension, classifier, _, sha = row.split("\t")
            coordinate = f"{group}:{artifact}"
            version, action, reason, owner = assignments[coordinate]
            require(owner == [source, project, publication] and source == ":" + build and original == comparison, row)
            seen.add(coordinate)
            suffix = "-" + classifier if classifier else ""
            path = f"{group.replace('.', '/')}/{artifact}/{version}/{artifact}-{version}{suffix}.{extension}"
            require(path not in files and all(re.fullmatch(r"[\w-][\w.+-]*", part) for part in path.split("/")), path)
            uniform = reason == "uniform release" and version == comparison == candidate
            files[path] = (action, build == "plugins", sha if uniform else None)
    require(len(sections) == 2 and seen == set(assignments) and {s.splitlines()[0] for s in sections} == {"plugins", "libraries"},
            f"Incomplete inventory in {record}")
    return files


def signed_file(root, path, keyring):
    file = root / path
    signature = root / (path + ".asc")
    for item in (file, signature):
        require(item.resolve() == root.resolve() / item.relative_to(root), f"Unexpected link {item}")
    result = subprocess.run(["gpgv", "--keyring", keyring, signature, file], capture_output=True)
    require(result.returncode == 0, f"Missing or untrusted signature for {file}: {result.stderr.decode()}")
    return digest(file.read_bytes())


def verify_marker(central, portal):
    # The Portal generates its own unsigned minimal POM. Accept only that
    # structure and the exact coordinates in the signed Central marker.
    pom = ElementTree.parse(central).getroot()
    namespace = "{http://maven.apache.org/POM/4.0.0}"
    fields = ("groupId", "artifactId", "version")

    def coordinate(node):
        return [(namespace + field, node.findtext(namespace + field)) for field in fields]

    target, = pom.findall(f"{namespace}dependencies/{namespace}dependency")
    expected = [(namespace + "modelVersion", "4.0.0"), *coordinate(pom), (namespace + "packaging", "pom"),
                (namespace + "dependencies", [(namespace + "dependency", coordinate(target))])]

    def contents(node):
        return [(child.tag, contents(child) if len(child) else child.text) for child in node]

    marker = ElementTree.parse(portal).getroot()
    require(marker.tag == namespace + "project" and contents(marker) == expected, f"Unexpected Portal marker {portal}")


def is_marker(path):
    return ".gradle.plugin/" in path and path.endswith(".pom")


def fetch_baseline(baseline, keyring):
    """Populate a fresh store only after all public reads have verified."""
    for name in ("repository", "portal"):
        require(not (baseline / name).exists(), f"Use a fresh baseline directory, found {baseline / name}")
    with TemporaryDirectory(dir=baseline) as temp:
        snapshot = Path(temp)
        for name in ("release.record", "staged.sha256"):
            if (baseline / name).is_file():
                (snapshot / name).write_bytes((baseline / name).read_bytes())

        def download(item):
            path, (_, plugin, _) = item
            destinations = [("repository", "https://repo.maven.apache.org/maven2/")]
            if plugin:
                destinations.append(("portal", "https://plugins.gradle.org/m2/"))
            for name, url in destinations:
                files = [path] if name == "portal" and is_marker(path) else [path, path + ".asc"]
                for file in files:
                    output = snapshot / name / file
                    output.parent.mkdir(parents=True, exist_ok=True)
                    subprocess.run(["curl", "-q", "--proto", "=https", "-fsSL", "--max-time", "60",
                                    "--retry", "2", "-o", output, url + file], check=True)

        with ThreadPoolExecutor(4) as workers:
            list(workers.map(download, inventory(snapshot / "release.record").items()))
        verified = verify_baseline(snapshot, keyring)
        for name in ("repository", "portal"):
            (snapshot / name).rename(baseline / name)
        return verified


def verify_baseline(baseline, keyring):
    record = baseline / "release.record"
    files = inventory(record)
    repository, portal = baseline / "repository", baseline / "portal"
    require(repository.resolve() != portal.resolve(), "Supply a separate Portal snapshot")
    expected = {path: sha for path, (_, _, sha) in files.items()}
    if None in expected.values():
        expected = read_hashes(baseline, record)
        require(expected.keys() == files.keys(), "Delivery inventory differs from release record")

    def check(path):
        sha = signed_file(repository, path, keyring)
        require(sha == expected[path], f"Central payload differs from approved bytes: {path}")
        if files[path][1]:
            if is_marker(path):
                require((portal / path).resolve() == portal.resolve() / path, f"Unexpected marker link {path}")
                verify_marker(repository / path, portal / path)
            else:
                require(signed_file(portal, path, keyring) == sha, f"Portal payload differs from Central: {path}")

    with ThreadPoolExecutor(4) as workers:
        list(workers.map(check, files))
    return expected


def read_hashes(directory, record):
    header, *rows = (directory / "staged.sha256").read_text().splitlines()
    require(header == digest(record.read_bytes()) + "  release.record", "Wrong record for staged hashes")
    hashes = {}
    for row in rows:
        sha, path = row.split("  ")
        require(path not in hashes, f"Duplicate payload {path}")
        hashes[path] = sha
    return hashes


def review_stage(baseline, keyring, stage, previous):
    record = stage / "release.record"
    hashes = [digest(record.read_bytes()) + "  release.record"]
    for path, (action, _, _) in sorted(inventory(record).items()):
        if action == "advance":
            require(path not in previous, f"Would overwrite {path}")
            sha = signed_file(baseline / "repository", path, keyring)
        else:
            sha = previous[path]
        hashes.append(f"{sha}  {path}")
    pending = stage / "staged.sha256.tmp"
    pending.write_text("\n".join(hashes) + "\n")
    pending.replace(stage / "staged.sha256")


if __name__ == "__main__":
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("baseline", type=Path)
    parser.add_argument("keyring", type=Path)
    action = parser.add_mutually_exclusive_group()
    action.add_argument("--fetch", action="store_true")
    action.add_argument("--stage", type=Path)
    args = parser.parse_args()
    if args.stage:
        (args.stage / "staged.sha256").unlink(missing_ok=True)
    verify = fetch_baseline if args.fetch else verify_baseline
    verified = verify(args.baseline, args.keyring.resolve())
    print(f"Verified Central payloads ({len(verified)}) and corresponding Portal publications")
    if args.stage:
        review_stage(args.baseline, args.keyring.resolve(), args.stage, verified)
