"""Compare all nine actual exports from three separate inspector runs, CPU-only."""
import sys
from pathlib import Path
import json
import hashlib
import nbformat

paths = [Path(p) for p in sys.argv[1:]]
assert len(paths) == 3
names = {p.name for p in paths[0].glob('*.ipynb')}
assert len(names) == 9
for path in paths[1:]:
    assert {p.name for p in path.glob('*.ipynb')} == names
for name in sorted(names):
    data = [(p/name).read_bytes() for p in paths]
    assert data[0] == data[1] == data[2]
    book = json.loads(data[0])
    nbformat.validate(nbformat.from_dict(book))
    src = next(c for c in book['cells'] if c['metadata'].get('cuda_lab', {}).get('task') == 'exported')['source'].split('\n', 1)[1]
    compile(src, name, 'exec')
    print(name, hashlib.sha256(data[0]).hexdigest(), hashlib.sha256(src.encode()).hexdigest())
print('27 actual downloads: all nine per-run notebook exports byte-identical across three exact-version runs.')
