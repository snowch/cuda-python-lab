from pathlib import Path
import json, math, ast, hashlib
root=Path(__file__).parent
oracles=json.loads((root/'oracle.json').read_text())
checks=[]
for fname,o in oracles.items():
    p=root/'candidate-results'/f'{fname}.py.json'
    case=json.loads(p.read_text())
    r=case["result"]; source=(root/'candidate-programs'/f'{fname}.py').read_bytes(); prior=(root/'programs'/f'{fname}.py').read_bytes()
    assert source==prior.replace(b',SCALE_DIVISOR)',b',np.float32(SCALE_DIVISOR))')
    assert hashlib.sha256(source).hexdigest()==case['sha']
    assert not r.get('error'),r
    lines=dict(l.split(' = ',1) for l in r['stdout'].splitlines())
    out=ast.literal_eval(lines['out']); shape=ast.literal_eval(lines['shape']); dtype=lines['dtype']
    assert shape==o['shape'] and dtype==o['dtype']
    assert len(out)==shape[0] and all(len(row)==shape[1] for row in out)
    a=[v for row in out for v in row]; b=[v for row in o['expected_actual'] for v in row]; c=[v for row in o['oracle'] for v in row]
    assert all(math.isfinite(v) for v in a)
    def close(ref):return all(abs(x-y)<=o['atol']+o['rtol']*abs(y) for x,y in zip(a,ref))
    assert close(b), (fname,out,o)
    intentional='wrong-' in fname
    assert close(c) != intentional,(fname,out,o)
    report=r['launchReport']; assert report['version']==1 and r['runId']==case['runId'] and len(report['launches'])==1 and r['launched']==1
    rec=report['launches'][0]
    threads=shape[0]*shape[1]
    assert rec=={'ordinal':1,'kernel':'online' if fname.startswith('attention') else 'decode','grid':[(threads+7)//8,1,1],'block':[8,1,1],'totalThreads':8*((threads+7)//8)}
    ptx=(root/'candidate-results'/f'{fname}.py.ptx').read_text(); assert ptx==r['ptx']
    assert '.entry ' in ptx
    assert 'ex2.approx.f32' in ptx
    if fname.startswith('attention'):
        for got,ref in zip(out,o['oracle']):
            assert got[-1]==ref[-1]
            if ref[-1]==0: assert all(v==0 for v in got)
    checks.append({'fixture':fname,'runId':case['runId'],'sha256':case['sha'],'ptx_sha256':hashlib.sha256(ptx.encode()).hexdigest(),'shape':shape,'finite':True,'launch':rec,'correct_reference_match':close(c),'expected_actual_match':close(b),'max_abs_error_expected_actual':max(abs(x-y) for x,y in zip(a,b))})
print(json.dumps(checks,indent=2))
(root/'verification.json').write_text(json.dumps(checks,indent=2)+'\n')
