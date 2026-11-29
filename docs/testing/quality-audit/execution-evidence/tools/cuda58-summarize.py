import collections
import json
import pathlib
import sys

staging = pathlib.Path(sys.argv[1])
routes = ('transfers coalescing divergence reduction histogram scan tiled-transpose '
          'matmul softmax gather stencil precision sync-debug fusion').split()
wanted = [(slug, width, theme) for slug in routes for width in (320,390,820,1440) for theme in ("light","dark")]
releases = {
    "baseline": ("0fe3126a994580be3a40bb035face9df106cf95b",
                 ("baseline-pilot","transfers-rest","baseline-a","baseline-b","baseline-c","baseline-d")),
    "main": ("f024391d731ff930c533e3df5892a823cadaef77", ("main-a","main-b","main-c","main-d"))
}

def states(path):
    for data in path.read_text().splitlines():
        yield json.loads(data)

report = {}
for build, (sha,batches) in releases.items():
    rows = {}
    failed, overflow, clipping, hidden = [], [], [], []
    statuses = collections.Counter()
    for batch in batches:
        path=staging/batch/"observations.jsonl"
        if not path.exists():
            continue
        for record in states(path):
            key=(record["route"],record["width"],record["requested_theme"])
            assert key not in rows, (batch,key)
            assert record["source_sha"] == sha
            assert key in wanted
            rows[key] = record
            prefix = {"key":key,"batch":batch}
            if record.get("error") or record["errors"] or not record.get("run_status","").startswith("Ran in GPGPU-Sim."):
                failed.append(dict(prefix,status=record.get("run_status"),error=record.get("error"),page_errors=record["errors"]))
            statuses[record.get("run_status","no result")] += 1
            for state in ("initial","run_focus","next_tab","result"):
                view=record.get(state)
                if not view:
                    continue
                if view["pageOverflow"]:
                    overflow.append(dict(prefix,state=state,pixels=view["pageOverflow"]))
                for node in view["clipping"]:
                    clipping.append(dict(prefix,state=state,**node))
            for node in record.get("initial",{}).get("geometry", []):
                if node["selector"] in ("#task-action","#task-evidence") and node["closed"]:
                    hidden.append(dict(prefix,**node))
    report[build]={"source_sha":sha,"expected":len(wanted),"captured":len(rows),"statuses":dict(statuses),
                   "missing":[list(key) for key in wanted if key not in rows],"failed":failed,
                   "overflow":overflow,"clipping":clipping,"task_disclosures":hidden}
print(json.dumps(report,indent=2,ensure_ascii=False))
