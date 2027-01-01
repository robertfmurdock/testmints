"""Prepare a signed release archive and restore only the approved inventory."""
import re
import subprocess
from pathlib import Path
from zipfile import ZipFile, ZIP_DEFLATED

from publication_inventory import digest, inventory, read_hashes, require, signed_file

BOOTSTRAP = "12.9.2"
COLUMNS = "coordinate\tversion\taction\treason\tbuild\tproject\tpublication"


def bootstrap(directory):
    report = (directory / "publication-fingerprints.tsv").read_bytes()
    require(digest(report) == "5dae060cc07caedcd5f80d7af81a1651005c53e9028b9316d956b6cf4e99e622",
            "Expected the reviewed 12.9.2 GitHub report")
    header, *rows = report.decode().splitlines()
    assignments = set()
    for row in rows:
        build, project, publication, group, artifact, version, *_ = row.split("\t")
        assignments.add(f"{group}:{artifact}\t{version}\tretain\tuniform release\t{build}\t{project}\t{publication}")
    lines = [BOOTSTRAP, COLUMNS, *sorted(assignments)]
    for producer in ("libraries", "plugins"):
        lines.extend(["", producer, header, *(row for row in rows if row.startswith(f":{producer}\t"))])
    body = ("\n".join(lines) + "\n").encode()
    record = f"selective-release-v1\t{digest(body)}\n".encode() + body
    require(digest(record) == "607a6acf66208e9b83a348b7603d99aa6e94fca2625d112a11ea266426e4fa8b",
            "Uniform release differs from verified capture")
    (directory / "release.record").write_bytes(record)
    (directory / "origins.tsv").write_text("".join(f"{BOOTSTRAP}\t{line.split()[0]}\n" for line in sorted(assignments)))


def assignments(directory):
    plan = (directory / "release.record").read_text().split("\n\n")[0]
    _, version, columns, *rows = plan.splitlines()
    require(columns == COLUMNS, columns)
    return version, [line.split("\t") for line in rows]


def seal(previous, stage, keyring, output):
    record = stage / "release.record"
    files = inventory(record)
    expected = read_hashes(stage, record)
    require(files.keys() == expected.keys(), "Different staged inventory")
    version, rows = assignments(stage)
    origins = (previous / "origins.tsv").read_text()
    deployed = set(origins.splitlines())
    index = []
    for name, origin, action, _, build, project, publication in rows:
        item = f"{origin}\t{name}"
        if action == "advance":
            require(item not in deployed, item)
            origins += item + "\n"
        else:
            require(item in deployed and origin != version, item)
        destination = "Central and Portal" if build == ":plugins" else "Central"
        if action == "advance":
            print(f"{destination}  {name}:{origin}")
    with ZipFile(output, "x", ZIP_DEFLATED) as archive:
        for path in sorted(files):
            directory, artifact, origin, _ = path.rsplit("/", 3)
            name = directory.replace("/", ".") + ":" + artifact
            index.append(f"{origin}\t{name}\t{path}\n")
            repository = previous / "repository"
            require(signed_file(repository, path, keyring) == expected[path], path)
            for file in (path, path + ".asc"):
                archive.write(repository / file, "repository/" + file)
        for file in ("release.record", "staged.sha256"):
            archive.write(stage / file, file)
        archive.writestr("origins.tsv", origins)
        archive.writestr("files.tsv", "".join(index))


def restore(archive, approval, version, directory):
    require(digest(archive.read_bytes()) == approval, "Archive does not match approval")
    with ZipFile(archive) as source:
        for name in ("release.record", "staged.sha256", "origins.tsv"):
            (directory / name).write_bytes(source.read(name))
    inventory(directory / "release.record")
    require(assignments(directory)[0] == version, "Wrong approved version")


def prepare(previous, candidate, directory, keyring):
    require(re.fullmatch(r"\d+\.\d+\.\d+", candidate) and candidate != previous, candidate)
    comparison, = {line.split("\t")[1] for line in (directory / "release.record").read_text().splitlines()
                   if line.startswith("publication-fingerprints-v1\t")}
    common = ["./gradlew", "--no-configuration-cache", f"-Pversion={comparison}",
              f"-PpublicationBaseline={directory}", f"-PselectiveKeyring={keyring}"]
    subprocess.run([*common, ":fetchPublicationBaseline"], check=True)
    subprocess.run([*common, ":planSelectivePublication", f"--candidate={candidate}"], check=True)
    stage = Path("build/selective")
    print((stage / "plan.tsv").read_text(), flush=True)
    subprocess.run([*common, ":stageSelectivePublication"], check=True)
    require(assignments(stage)[0] == candidate, candidate)
    output = Path("build/publications.zip")
    seal(directory, stage, keyring, output)
    return digest(output.read_bytes())
