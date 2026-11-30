"""Verify actual notebook downloads and archived simulator records with CPU arithmetic."""
import hashlib
import json
from pathlib import Path
import nbformat

root = Path(__file__).parent / "browser"
reference = {}
names = {"starter", "preview-multiply", "multiply", "preview-count", "count", "undo", "restore", "custom"}
run_ids = set()
for size in ("390-light", "820-dark"):
    directory = root / size
    assert {p.stem for p in directory.glob("*.ipynb")} == names
    programs = {}
    for path in sorted(directory.glob("*.ipynb")):
        raw = path.read_bytes()
        book = json.loads(raw)
        nbformat.validate(nbformat.from_dict(book))
        cell = next(cell for cell in book["cells"] if cell["metadata"].get("cuda_lab", {}).get("task") == "exported")
        magic, source = cell["source"].split("\n", 1)
        assert magic == "%%experiment grid-stride stride-16 exported"
        compile(source, path.name, "exec")
        programs[path.stem] = source
        reference.setdefault(path.stem, raw)
        assert reference[path.stem] == raw
        print(size, path.name, "source SHA256", hashlib.sha256(source.encode()).hexdigest())
    assert programs["starter"] == programs["preview-multiply"] == programs["restore"]
    assert programs["multiply"] == programs["preview-count"] == programs["undo"]
    owners = [[thread for thread in range(8) if thread <= i and (i - thread) % 4 == 0] for i in range(35)]
    runs = json.loads((directory / "runs.json").read_text())
    assert {run["label"] for run in runs} == {"multiply", "count"}
    for run in runs:
        label = run["label"]
        result = run["result"]
        assert result["source"] == programs[label]
        assert result["caseId"] == "stride-16"
        assert result["runId"] == result["launchReport"]["runId"] and result["runId"] not in run_ids
        run_ids.add(result["runId"])
        assert run["sourceSha256"] == hashlib.sha256(result["source"].encode()).hexdigest()
        assert owners[7] == run["owner7"] == [3, 7]
        expected = [2 * (i + 1) for i in range(35)] if label == "multiply" else [len(group) for group in owners]
        assert run["expected"] == expected
        actual = json.loads(result["output"].removeprefix("out = "))
        assert actual == expected
        print(size, label, "run", result["runId"], "matched all 35 values", "out[7] =", actual[7])
assert len(run_ids) == 4
print("16 downloads validated. All 140 simulator values match independent CPU calculations.")
