import hashlib,json,pathlib,sys
import nbformat
root=pathlib.Path(sys.argv[1])
load=lambda p:json.loads((root/p).read_text())
runs=load('runs.json')
offline=load('downloaded-offline.json')
geometry=load('geometry.json')+load('fresh-geometry.json')
hash_text=lambda s:hashlib.sha256(s.encode()).hexdigest()
hash_bytes=lambda b:hashlib.sha256(b).hexdigest()
for r in runs:
    p=root/f"{r['slug']}--{r['fixture']}--{r['label']}"
    src=p.with_suffix('.py').read_text()
    nb_bytes=p.with_suffix('.ipynb').read_bytes()
    nb=nbformat.reads(nb_bytes.decode(),as_version=4)
    nbformat.validate(nb)
    program=[c.source for c in nb.cells if c.cell_type=='code' and c.source==src]
    assert len(program)==1, str(p)
    compile(src,str(p),'exec')
    assert hash_text(src)==r['sourceSha256']==r['notebookSourceSha256']
    assert hash_bytes(nb_bytes)==r['notebookFileSha256']
    assert src==r['result']['source']
    assert r['result']['caseId']==r['fixture']
    assert r['result']['runId']==r['result']['launchReport']['runId']
    assert r['result']['output']==r['visibleOutput']
    assert not r['result']['error']
    print('validated',p.name,r['sourceSha256'],r['result']['runId'])
for p in sorted(root.glob('*--revisited.ipynb')):
    src=p.with_suffix('.py').read_text()
    nb=nbformat.read(p,as_version=4)
    nbformat.validate(nb)
    assert any(c.cell_type=='code' and c.source==src for c in nb.cells)
    compile(src,str(p),'exec')
    print('validated',p.name,hash_text(src))
ids=[r['result']['runId'] for r in runs+offline]
assert len(ids)==len(set(ids))==30
prescribed=[r for r in runs if r['label'] in ('worked','guided-negative','staged-reference')]
values=lambda r:len(json.loads(r['result']['output'].splitlines()[0].split('=',1)[1]))
assert len(prescribed)==12
assert len(geometry)==48
assert all(g['scrollWidth']<=g['viewport'] and 0<=g['editorToRun']<=44 for g in geometry)
summary={'primary_runs':len(runs),'offline_runs':len(offline),'unique_run_ids':len(set(ids)),'actual_values':sum(map(values,runs+offline)),'prescribed_cases':len(prescribed),'prescribed_values':sum(map(values,prescribed)),'distinct_submitted_sources':len({r['sourceSha256'] for r in runs}),'geometry_records':len(geometry),'max_editor_to_run_css_px':max(g['editorToRun'] for g in geometry),'max_root_overflow_css_px':max(g['scrollWidth']-g['viewport'] for g in geometry),'screenshots':len(list(root.glob('*.jpg')))}
print(json.dumps(summary,indent=2))
(root/'summary.json').write_text(json.dumps(summary,indent=2)+'\n')
