"""Independently verify integrated runs with materialized reference, not mastery assessment."""
from pathlib import Path
import json, ast, hashlib, math, struct
root=Path('/workspace/sim152-integrated')
fixtures=json.loads(Path('/workspace/sim152-evidence/fixtures.json').read_text())
f32=lambda x:struct.unpack('<f',struct.pack('<f',x))[0]
def materialize(q,k,v,scale,pos):
    valid=[i for i in range(len(k)) if i<=pos]
    if not valid:return [0.0]*len(v[0]),0
    scores=[math.fsum(a*b for a,b in zip(q,k[j]))*scale for j in valid]
    weights=[math.exp(score-max(scores)) for score in scores]
    return [f32(math.fsum(w*v[i][j] for w,i in zip(weights,valid))/math.fsum(weights)) for j in range(len(v[0]))],1
def wrong_numerator(q,k,v,scale,pos):
    maximum=None; den=0.; num=[0.]*len(v[0])
    for i in range(len(k)):
        if i>pos:continue
        s=math.fsum(a*b for a,b in zip(q,k[i]))*scale
        m=s if maximum is None else max(maximum,s)
        w=math.exp(s-m); f=0 if maximum is None else math.exp(maximum-m)
        den=den*f+w
        num=[x+w*y for x,y in zip(num,v[i])]
        maximum=m
    return ([f32(x/den) for x in num],1) if den else ([0.]*len(v[0]),0)
def expected(f,wrong=False):
    if f['lab']=='attention':
        return [x+[valid] for q,pos in zip(f['q'],f['pos']) for x,valid in [(wrong_numerator if wrong else materialize)(q,f['k'],f['v'],f['scale'],pos)]]
    g=lambda h:h%f['kvHeads'] if wrong else h//(f['qHeads']//f['kvHeads'])
    return [materialize(q,f['k'][g(h)],f['v'][g(h)],f['scale'],f['length']-1)[0] for h,q in enumerate(f['q'])]
def fit(actual,ref):return len(actual)==len(ref) and all(len(a)==len(b) and all(math.isfinite(x) and abs(x-y)<=2e-5+2e-5*abs(y) for x,y in zip(a,b)) for a,b in zip(actual,ref))
data=json.loads((root/'runs.json').read_text())
used=set(); records=[]
for r in data:
    lab=r['slug'][len('mastery-'):]
    if lab not in ('attention','kv-cache'):continue
    f=next(f for f in fixtures if f['lab']==lab and f['id']==r['fixture'])
    label=r['label']; actual=r['result']
    lines=dict(row.split(' = ',1) for row in actual['output'].splitlines())
    out=ast.literal_eval(lines['out']); shape=ast.literal_eval(lines['shape']); assert lines['dtype']=='float32'
    true=expected(f)
    neg='wrong' in label or label=='prescribed-negative'
    ref=expected(f,True) if neg else [[-9999]*len(row) for row in true] if label=='blank' else true
    assert shape == [len(true),len(true[0])] and fit(out,ref)
    assert fit(out,true)==(not neg and label!='blank'), (lab,f['id'],label,out,true)
    assert r['assessment']['passed']==fit(out,true)
    if lab=='attention' and label!='blank':
        assert all(a[-1]==b[-1] for a,b in zip(out,true))
        assert all(a==b for a,b in zip(out,true) if b[-1]==0)
    assert actual['status']=='Ran in GPGPU-Sim.' and not actual['error'] and r['visibleStatus']==actual['status'] and r['visibleOutput']==actual['output']
    run_id=actual['runId']; assert run_id not in used; used.add(run_id)
    assert actual['caseId']==f['id'] and actual['launchReport']['runId']==run_id
    expected_launch={'ordinal':1,'kernel':'online' if lab=='attention' else 'decode','grid':[(shape[0]*shape[1]+7)//8,1,1],'block':[8,1,1],'totalThreads':(shape[0]*shape[1]+7)//8*8}
    assert actual['launchReport']['launches']==[expected_launch]
    stem=f"{r['slug']}--{f['id']}--{label}"
    py=(root/(stem+'.py')).read_text()
    assert py==actual['source']
    sha=lambda x:hashlib.sha256(x).hexdigest()
    assert sha(py.encode())==r['sourceSHA256']
    nb=(root/(stem+'.ipynb')).read_bytes(); assert sha(nb)==r['notebookSHA256']
    j=json.loads(nb);assert j['metadata']['cuda_lab']['case']==f['id'] and j['cells'][-1]['source']==py
    ptx=(root/(stem+'.ptx')).read_text();assert ptx==actual['ptx']
    assert 'np.float32(SCALE_DIVISOR)' in py
    records.append({'lab':lab,'fixture':f['id'],'label':label,'runId':run_id,'shape':shape,'maxAbsError':max(abs(x-y) for a,b in zip(out,ref) for x,y in zip(a,b)),'correctRefMatch':fit(out,true),'expectedBranchMatch':fit(out,ref),'verifiedExactSourceAndNotebook':True,'launch':expected_launch})
assert len(records)==12, len(records)
print(json.dumps(records,indent=2))
