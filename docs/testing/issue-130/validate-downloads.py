"""Validate archived browser downloads and CPU-only compiler reference values."""
from pathlib import Path
import ast
import hashlib
import json
import sys

import nbformat
import numpy as np

directory = Path(sys.argv[1]) if len(sys.argv) > 1 else Path(__file__).parent
records = json.loads((directory / "runs.json").read_text())
pairs = list(sorted(path for path in directory.glob("*.py") if path.with_suffix(".ipynb").is_file()))
assert len(pairs) == 6
for py in pairs:
    source = py.read_text()
    book = nbformat.read(py.with_suffix(".ipynb"), as_version=4)
    nbformat.validate(book)
    selected = next(cell for cell in book.cells if cell.metadata.get("cuda_lab", {}).get("task") == "exported")
    assert selected.source.split("\n", 1)[1] == source
    digest = hashlib.sha256(source.encode()).hexdigest()
    matched = [record for record in records if record["sourceSha256"] == digest]
    assert len(matched) == 1 and matched[0]["result"]["source"] == source
    for cell in book.cells:
        if cell.cell_type == "code":
            syntax = cell.source.split("\n", 1)[1] if cell.source.startswith("%%experiment ") else cell.source
            ast.parse(syntax)
    print(py.name, source.count("\n"), matched[0]["result"]["runId"], "exact source / valid notebook / Python syntax")

compiler = nbformat.read(directory / "compiler.ipynb", as_version=4)
nbformat.validate(compiler)
for index, cell in enumerate(compiler.cells):
    if cell.cell_type == "code":
        ast.parse(cell.source)
        assert "%pip install" not in cell.source
        print("compiler cell", index, "syntax valid")

assert "NATIVE_READY = lab_preflight()" in compiler.cells[2].source
assert compiler.cells[3].source.startswith("if not NATIVE_READY:")
for bias in [1, 7, 11]:
    values = np.arange(1024, dtype=np.float32)
    independent = (values.astype(np.float64) + bias).astype(np.float32)
    expected = np.arange(bias, bias + 1024, dtype=np.float32)
    np.testing.assert_array_equal(independent, expected)
    print("CPU reference only, bias", bias, "first", independent[0], "last", independent[-1],
          "shape", independent.shape, "dtype", independent.dtype)

print("Validated actual downloads and CPU references; no native execution or package install.")
