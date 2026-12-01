import hashlib, json
from pathlib import Path
root=Path(__file__).resolve().parent
rows=[json.loads(s) for s in (root/'browser/runs.jsonl').read_text().splitlines()]
assert len(rows)==4
assert [r['fixture']['id'] for r in rows]==['worked','skip-later-blocks','held-out-empty-middle-block','held-out-all-discarded']
ids=set()
count=0
for r in rows:
    assert r['passed'] and r['runRequested'] and r['status']=='Ran in GPGPU-Sim.'
    assert r['runId'] and r['runId']!=r['previousRunId'] and r['runId'] not in ids
    ids.add(r['runId'])
    assert r['caseId']==r['resultCaseId']=='one'
    assert r['displayStatus']==r['status'] and r['displayStdout']==r['stdout']
    h=hashlib.sha256((root/'browser'/f"{r['id']}.py").read_bytes()).hexdigest()
    assert h==r['sourceSHA256']==r['submittedSourceSHA256']==r['resultSourceSHA256']
    f=r['fixture']; vs=f['input']; fs=f['flags']; n=len(vs)
    local=[sum(fs[(i//4)*4:i+1]) for i in range(n)]
    totals=[sum(fs[i:i+4]) for i in range(0,n,4)]
    prefix=[sum(fs[:i+1]) for i in range(n)]
    keep=[v for v,flag in zip(vs,fs) if flag]
    out=keep+[-9999]*(n-len(keep))
    skip=f['id']=='skip-later-blocks'
    if skip:
        prefix=prefix[:4]+[-9999]*(n-4)
        keep=[v for v,flag in zip(vs[:4],fs[:4]) if flag]
        out=keep+[-9999]*(n-len(keep))
    assert r['matchesOracle']==(not skip)
    for name,ref in [('local',local),('totals',totals),('prefix',prefix),('out',out)]:
        observed=r['actual'][name]
        assert observed==ref,(r['id'],name,observed,ref)
        assert r['actual'][name+'_shape']==[len(ref)]
        assert r['actual'][name+'_dtype']=='int32'
        count+=len(ref)
    print(r['id'],r['runId'],h,'safe counterexample' if skip else 'reference match',f'{sum(map(len,[local,totals,prefix,out]))} integers')
print('Independent raw verification:',len(rows),'unique fresh runs;',count,'integers, all shapes and dtypes; all source hashes and visible/stored identities match.')
