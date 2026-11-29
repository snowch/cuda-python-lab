import collections
import json
import subprocess
import sys
from pathlib import Path

artifact = Path(sys.argv[1])
out = {}
for batch in sorted((artifact / "matrix").iterdir()):
    if not batch.is_dir():
        continue
    rows = [json.loads(line) for line in (batch / "observations.jsonl").read_text().splitlines()]
    assert (batch / "exit").read_text().strip() == "0"
    subprocess.run(["sha256sum", "-c", "SHA256SUMS"], cwd=batch, check=True, capture_output=True)
    images = subprocess.check_output(["tar", "--zstd", "-tf", str(batch / "screenshots.tar.zst")], text=True).splitlines()
    assert len(images) == len(set(images))
    assert all(image.startswith(batch.name + "/") for image in images)
    for row in rows:
        expected = f'{batch.name}/{row["route"]}-{row["width"]}-{row["requested_theme"]}'
        for key, suffix in (("initial","initial"),("run_focus","run-focus"),("result","result")):
            if key in row:
                assert row[key]["reducedMotion"] is True
                assert row[key]["theme"] == row["requested_theme"]
                assert row[key]["width"] == row["width"]
                assert expected + "-" + suffix + ".png" in images
    out[batch.name] = {"records":len(rows),"images":len(images)}

rows_by_build = collections.defaultdict(dict)
for batch in out:
    build = "main" if batch.startswith("main") else "baseline"
    for line in (artifact/"matrix"/batch/"observations.jsonl").read_text().splitlines():
        row = json.loads(line)
        key = (row["route"],row["width"],row["requested_theme"])
        assert key not in rows_by_build[build]
        rows_by_build[build][key] = row
paired = sorted(rows_by_build["baseline"].keys() & rows_by_build["main"].keys())
diff = [{"route":key[0],"width":key[1],"theme":key[2]}
        for key in paired if rows_by_build["baseline"][key].get("stdout")!=rows_by_build["main"][key].get("stdout")]
print(json.dumps({"batches":out,"paired_configurations":len(paired),"different_console_output":diff},indent=2))
