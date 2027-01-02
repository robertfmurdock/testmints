"""Coordinate Maven preparation and read approved inventory for registry checks."""
import re
import subprocess
from pathlib import Path
from zipfile import ZipFile

from publication_inventory import digest, inventory, require

COLUMNS = "coordinate\tversion\taction\treason\tbuild\tproject\tpublication"


def assignments(directory):
    plan = (directory / "release.record").read_text().split("\n\n")[0]
    _, version, columns, *rows = plan.splitlines()
    require(columns == COLUMNS, columns)
    return version, [line.split("\t") for line in rows]


def restore(archive, approval, version, directory):
    require(digest(archive.read_bytes()) == approval, "Archive does not match approval")
    with ZipFile(archive) as source:
        for name in ("release.record", "staged.sha256"):
            (directory / name).write_bytes(source.read(name))
    inventory(directory / "release.record")
    require(assignments(directory)[0] == version, "Wrong approved version")


def prepare(previous, candidate, directory, keyring, comparison_args):
    require(re.fullmatch(r"\d+\.\d+\.\d+", candidate) and candidate != previous, candidate)
    comparison, = {line.split("\t")[1] for line in (directory / "release.record").read_text().splitlines()
                   if line.startswith("publication-fingerprints-v1\t")}
    common = ["./gradlew", "--no-configuration-cache", f"-Pversion={comparison}",
              f"-PpublicationBaseline={directory}", f"-PselectiveKeyring={keyring}", *comparison_args]
    subprocess.run([*common, ":fetchPublicationBaseline"], check=True)
    subprocess.run([*common, ":planSelectivePublication", f"--candidate={candidate}"], check=True)
    stage = Path("build/selective")
    print((stage / "plan.tsv").read_text(), flush=True)
    subprocess.run([*common, ":stageSelectivePublication"], check=True)
    require(assignments(stage)[0] == candidate, candidate)
    output = Path("build/publications.zip")
    return digest(output.read_bytes())
