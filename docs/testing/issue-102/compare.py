"""Account for every historical record without rewriting the historical ledgers."""
import collections
import hashlib
import json
from pathlib import Path

root = Path(__file__).resolve().parents[3]
previous = root / "docs/testing/issue-99/guided-runs.jsonl"
tiny = root / "docs/testing/issue-93/tiny-runs.jsonl"
current = Path(__file__).with_name("guided-runs.jsonl")

def key(row):
    return row["slug"], row["fixture"], row["task"]

def records(path):
    lines = path.read_text().splitlines()
    rows = {key(row): row for row in map(json.loads, lines)}
    assert len(rows) == len(lines)
    return rows

def runs(row):
    return row["runs"] if "runs" in row else [row]

def sig(row):
    return [item["sourceSha256"] for item in runs(row)]

def stdout(row):
    return [item["output"] for item in runs(row)]

def identity(path, rows):
    result = {"sha256":hashlib.sha256(path.read_bytes()).hexdigest(), "records":len(rows)}
    if path != current:
        result["path"] = str(path.relative_to(root))
    return result

a,b,c = map(records, (previous, tiny, current))
shared = set(a) & set(c)
retired = {("vector-add", case, "pristine") for case in ("partial-32","partial-16","exact-32")}
retired |= {("vector-add","partial-32",task) for task in ("launch","owner","narrow")}
assert len(a)==96 and len(b)==4 and len(c)==94 and len(shared)==90
assert set(a)-set(c)==retired and set(c)-set(a)==set(b)
assert all(sig(a[k])==sig(c[k]) and a[k].get("startingSource")==c[k].get("startingSource") for k in shared)
assert all(sig(b[k])==sig(c[k]) and b[k].get("startingSource")==c[k].get("startingSource") for k in b)
diff = [{"key":k,"previous":stdout(a[k]),"current":stdout(c[k])} for k in sorted(shared) if stdout(a[k])!=stdout(c[k])]
counts = dict(collections.Counter("pristine" if r["task"]=="pristine" else "reason" if "reasoning" in r else "run" for r in c.values()))
assert counts=={"pristine":36,"run":47,"reason":11}
# A permitted race outcome may vary. Raw differences remain recorded below.
print(json.dumps({"previous":identity(previous,a),"tinyArchive":identity(tiny,b),
                  "current":dict(identity(current,c),counts=counts),
                  "removed":sorted(set(a)-set(c)),"added":sorted(set(c)-set(a)),
                  "nonRetired":{"records":len(shared),"allStartAndExecutionSourceHashesMatch":True,"rawOutputDifferences":diff},
                  "tinyArchiveSourceHashesMatch":True},indent=2))
