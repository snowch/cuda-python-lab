"""CPU-only structural/source/assessment verification of actual downloaded notebooks."""
from pathlib import Path
import hashlib
import json
import runpy
import nbformat
import numpy as np

ROOT = Path(__file__).resolve().parents[4]
checker = runpy.run_path(str(ROOT / "tests/test_notebooks.py"))
expected = {
    "starter-2x2": "2 blocks × 2 threads",
    "regrouped-1x4": "1 block × 4 threads",
    "insufficient-1x2": "1 block × 2 threads",
    "undo-1x4": "1 block × 4 threads",
    "restored-2x2": "2 blocks × 2 threads",
    "unseen-1x1": "1 block × 1 thread",
    "custom-uninferred": "Not inferred for custom Python. Inspect the launch in your exported program.",
}
directory = Path(__file__).resolve().parent / "downloads"
for p in sorted(directory.glob("*.ipynb")):
    book = json.loads(p.read_bytes())
    nbformat.validate(nbformat.from_dict(book))
    exported = next(c for c in book["cells"] if c["metadata"].get("cuda_lab", {}).get("task") == "exported")
    magic, source = exported["source"].split("\n", 1)
    assert magic == "%%experiment vector-add three exported"
    assert exported["metadata"]["cuda_lab"] == {"case": "three", "task": "exported"}
    compile(source, str(p), "exec")
    print(p.name, "source SHA256", hashlib.sha256(source.encode()).hexdigest())
    for i in (0, 3):
        lines = book["cells"][i]["source"].splitlines()
        ref = "**Starter case (reference only)** · Three elements · 2 blocks of 2 · `three`"
        launch = "**Current exported launch (from source)** · " + expected[p.stem]
        assert [line for line in lines if line.startswith("**Starter case (reference only)**")] == [ref]
        assert [line for line in lines if line.startswith("**Current exported launch (from source)**")] == [launch]
        print(f"  cell {i}: {ref}\n  cell {i}: {launch}")
    if p.stem == "custom-uninferred":
        ns = checker["setup"](book)
        verdict, log = checker["check"](ns, "three", "exported", source, np.array([11, 22, 33], dtype=np.float32))
        assert verdict == "unassessed" and "Objective unassessed" in log
        print("  CPU-only assessment of supplied reference array:", verdict)
assert {p.stem for p in directory.glob("*.ipynb")} == set(expected)
print("7/7 actual browser downloads validated; Python sources compile; no physical CUDA execution claimed")
