#!/usr/bin/env python3
"""Preserve the two existing #87 Gate 4 archives. No simulator execution."""
import argparse
import hashlib
import json
from pathlib import Path
from zipfile import ZipFile

ARCHIVES = {
    "15374614626": ("46413849784", "3eed2a6ce80a7073638770b85af532db5b3a23f5bf1a110d45dbba483189f879", "664c9a0711b7d6d53103083d00273aded5c4bcbc"),
    "15380236104": ("46422344207", "94ab932d44f1dd64ac5afbd784da216dee62a065fe82b7d9ee80423809ca4c07", "09f41f15388fbab5d07ebc98f8d05ff36beeb93e"),
}
EXPECTED_MANIFEST = "fb0e599d1095d0febaa27831a7d972d69a74712f782811fda4cdfb7aeb5faf4c"
OMIT = {
    "gate4-assets/run-ptx.js": "779773dc2b78d939bebb9730794669e76712958904729ea45ed5affabe020abb",
    "gate4-assets/run-ptx.wasm": "215a52a53a0ef205f1828024ae8bd217c8d251d5a2ca104c590801d96f7786ab",
}


def digest(data):
    return hashlib.sha256(data).hexdigest()


def prepare(source, dest):
    if dest.exists():
        raise ValueError(f"Destination must be new: {dest}")
    manifest = {"format": 1, "archives": {}}
    objects = {}
    for aid, (run, expected, head) in ARCHIVES.items():
        path = source / f"github-actions-artifact-{aid}.zip"
        raw = path.read_bytes()
        if digest(raw) != expected:
            raise ValueError(f"Archive SHA256 mismatch: {aid}")
        with ZipFile(path) as z:
            names = z.namelist()
            if len(set(names)) != len(names) or z.testzip() is not None:
                raise ValueError(f"Duplicate names or CRC failure: {aid}")
            if not set(OMIT).issubset(names):
                raise ValueError(f"Missing expected binary assets: {aid}")
            if f"pr_head={head}" not in z.read("course-checkout.txt").decode().splitlines():
                raise ValueError(f"Wrong PR head: {aid}")
            entries = {}
            for name in sorted(names):
                b = z.read(name)
                sha = digest(b)
                row = {"bytes": len(b), "sha256": sha}
                if name in OMIT:
                    if sha != OMIT[name]:
                        raise ValueError(f"Binary digest mismatch: {name}")
                    row["omitted"] = "compiled simulator asset"
                else:
                    if name != "input-u32le.bin":
                        b.decode("utf-8")
                        if b"\x00" in b:
                            raise ValueError(f"Unexpected binary: {name}")
                    rel = f"objects/{sha}" + (".bin" if name == "input-u32le.bin" else ".txt")
                    if rel in objects and objects[rel] != b:
                        raise ValueError("Object digest collision")
                    objects[rel] = b
                    row["object"] = rel
                entries[name] = row
            manifest["archives"][aid] = {"run": run, "head": head, "sha256": expected, "bytes": len(raw), "entries": entries}
    dest.mkdir(parents=True)
    for rel, b in objects.items():
        path = dest / rel
        path.parent.mkdir(exist_ok=True)
        path.write_bytes(b)
    raw_manifest = (json.dumps(manifest, indent=2, sort_keys=True) + "\n").encode()
    (dest / "manifest.json").write_bytes(raw_manifest)
    verify(dest)
    print(f"manifest SHA256 {digest(raw_manifest)}; {len(objects)} unique objects, {sum(map(len, objects.values()))} object bytes")


def verify(dest):
    raw = (dest / "manifest.json").read_bytes()
    if digest(raw) != EXPECTED_MANIFEST:
        raise ValueError("Unexpected manifest SHA256")
    m = json.loads(raw)
    if set(m["archives"]) != set(ARCHIVES):
        raise ValueError("Unexpected archive IDs")
    expected_paths = set()
    for aid, a in m["archives"].items():
        run, sha, head = ARCHIVES[aid]
        if (a["run"], a["sha256"], a["head"]) != (run, sha, head):
            raise ValueError(f"Archive metadata mismatch: {aid}")
        for name, row in a["entries"].items():
            if name in OMIT:
                if row.get("sha256") != OMIT[name] or "object" in row:
                    raise ValueError(f"Incorrect omission: {name}")
                continue
            rel = f"objects/{row['sha256']}" + (".bin" if name == "input-u32le.bin" else ".txt")
            if row["object"] != rel:
                raise ValueError(f"Invalid object mapping: {name}")
            b = (dest / rel).read_bytes()
            if len(b) != row["bytes"] or digest(b) != row["sha256"]:
                raise ValueError(f"Object mismatch: {name}")
            expected_paths.add(rel)
    actual = {p.relative_to(dest).as_posix() for p in (dest / "objects").iterdir()}
    if actual != expected_paths:
        raise ValueError("Unexpected or missing object files")
    print(f"Verified {len(expected_paths)} retained objects")


def main():
    p = argparse.ArgumentParser(description=__doc__)
    p.add_argument("dest", type=Path)
    p.add_argument("--archives", type=Path)
    a = p.parse_args()
    if a.archives is None:
        verify(a.dest)
    else:
        prepare(a.archives, a.dest)


if __name__ == "__main__":
    main()
