"""Import exported Chrome Trace Event files into actual Perfetto Trace Processor."""
import collections
import csv
import hashlib
import io
import json
import subprocess
import sys
from pathlib import Path

tool = Path(sys.argv[1]).resolve()
directory = Path(sys.argv[2])
out = Path(sys.argv[3])
out.mkdir(parents=True, exist_ok=True)
query = "SELECT s.name,s.ts,s.dur,t.tid FROM slice s LEFT JOIN thread_track tt ON s.track_id=tt.id LEFT JOIN thread t ON tt.utid=t.utid ORDER BY s.ts,s.id"
version = subprocess.run([str(tool), "--version"], capture_output=True, text=True, check=True)
report = {"version":version.stdout.strip(), "binarySha256":hashlib.sha256(tool.read_bytes()).hexdigest(), "sql":query, "imports":[]}
for path in sorted(directory.glob("*.json")):
    if path.name == "runs.json":
        continue
    trace = json.loads(path.read_text())
    expected = collections.Counter((e["name"], e["ts"]*1000, e.get("dur",0)*1000, e["tid"]) for e in trace["traceEvents"] if e["ph"]!="M")
    run = subprocess.run([str(tool),"query","--format","csv",str(path),query],capture_output=True,text=True)
    (out/(path.stem+".csv")).write_text(run.stdout)
    (out/(path.stem+".stderr")).write_text(run.stderr)
    assert run.returncode == 0, run.stderr
    observed = collections.Counter((r["name"],int(r["ts"]),int(r["dur"]),int(r["tid"])) for r in csv.DictReader(io.StringIO(run.stdout)))
    assert observed==expected, (path.name,expected-observed,observed-expected)
    report["imports"].append({"file":path.name,"sha256":hashlib.sha256(path.read_bytes()).hexdigest(),"status":trace["metadata"]["status"],"complete":trace["metadata"]["complete"],"slices":sum(observed.values()),"windowUs":next(e["dur"] for e in trace["traceEvents"] if e["name"]=="Run request"),"allSliceTimesAndTracksMatch":True,"exit":run.returncode})
(out/"perfetto.json").write_text(json.dumps(report,indent=2)+"\n")
print(json.dumps(report,indent=2))
