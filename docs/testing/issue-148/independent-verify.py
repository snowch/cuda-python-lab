"""Independent replay of bounded submitted arithmetic, not GPU execution."""
import ast,hashlib,json
from pathlib import Path
root=Path(__file__).parent
online=json.loads((root/'runs.json').read_text()); off=json.loads((root/'offline-runs.json').read_text())
rows=online+[r for r in off if 'result' in r]
def sha(v):return hashlib.sha256(v).hexdigest()
seen=set(); results=[]
for row in rows:
    r=row['result']; source=r['source']; lab=row['slug'].split('-')[-1]
    tree=ast.parse(source)
    values={n.targets[0].id:ast.literal_eval(n.value) for n in tree.body if isinstance(n,ast.Assign) and isinstance(n.targets[0],ast.Name) and n.targets[0].id in ['TERMS','VALUES','MASK','A','B','STEPS']}
    kernel=next(n for n in tree.body if isinstance(n,ast.FunctionDef))
    blank=len(kernel.body)==1 and isinstance(kernel.body[0],ast.Pass)
    if lab=='registers':
        terms=values['TERMS']; oracle=[sum(t) for t in terms]
        expected=[a+b-c-d for a,b,c,d in terms] if 'left - right' in source or 'a + b - c - d' in source else oracle
    elif lab=='primitives':
        selected=[v for i,v in enumerate(values['VALUES']) if values['MASK']&(1<<i)];oracle=[sum(selected),sum(v>0 for v in selected)]
        expected=[-oracle[0],oracle[1]] if 'total - values[i]' in source else oracle
    elif lab=='streams':
        items=values['A']+values['B'];oracle=[2*x+1 for x in items]
        expected=[3*x+1 for x in items] if '3 * values[i]' in source else oracle
    elif lab=='roofline':
        items=values['VALUES'];steps=values['STEPS'];oracle=[(x+1)*2**steps-1 for x in items]
        # Independent closed form; storage dtype is not instruction precision.
        expected=[x*2**steps for x in items] if '2.0 * x + 0.0' in source else oracle
    else:raise AssertionError(lab)
    if blank:expected=[-9999]*len(expected)
    fields={}
    for line in r['output'].splitlines():
        key,val=line.split(' = ',1);fields[key]=val if key=='dtype' else json.loads(val)
    assert fields=={'out':expected,'shape':[len(expected)],'dtype':'float32' if lab=='roofline' else 'int32'},row
    assert r['runId'] not in seen and r['launchReport']['runId']==r['runId'];seen.add(r['runId'])
    assert row['visibleOutput']==r['output'] and row['visibleStatus']==r['status']=='Ran in GPGPU-Sim.'
    launches=r['launchReport']['launches']
    assert len(launches)==(2 if lab=='streams' else 1)
    assert all(x['grid']==[1,1,1] and x['block']==([1,1,1] if lab=='primitives' else [8,1,1]) for x in launches)
    if 'assessment' in row:
        stem=row['slug']+'--'+row['fixture']+'--'+row['label']
        raw=(root/(stem+'.py')).read_bytes(); nb=(root/(stem+'.ipynb')).read_bytes()
        assert raw.decode()==source and sha(raw)==row['sourceSHA256'] and sha(nb)==row['notebookSHA256']
        book=json.loads(nb);assert book['cells'][-1]['source']==source and book['metadata']['cuda_lab']['case']==r['caseId']==row['fixture']
        assert row['assessment']['passed']==(not blank and expected==oracle)
        assert row['assessment']['fields']==fields
    results.append({'slug':row['slug'],'case':r['caseId'],'label':row.get('label','offline'),'runId':r['runId'],'observed':fields,'expected':expected,'sourceSHA256':sha(source.encode()),'launches':len(launches)})
assert len(results)==33
(root/'independent-reconciliation.json').write_text(json.dumps(results,indent=2)+'\n')
print(len(results),'unique actual run records,',sum(len(x['expected']) for x in results),'independently recalculated elements,',sum(x['launches'] for x in results),'observed launches, exact hashes/exports/identity matched')
