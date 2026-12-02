"""Independently reconstruct expected integer arrays from actual downloaded
source inputs, then compare every field and source/run identity. CPU only."""
import ast,hashlib,json,pathlib,sys
import nbformat
root=pathlib.Path(sys.argv[1])
get=lambda name:json.loads((root/name).read_text())
sha=lambda b:hashlib.sha256(b).hexdigest()
runs=get('runs.json')
offline=get('offline-runs.json')
geometry=get('geometry.json')+get('fresh-geometry.json')
def inputs(source):
    tree=ast.parse(source)
    return {n.targets[0].id:ast.literal_eval(n.value) for n in tree.body if isinstance(n,ast.Assign) and isinstance(n.targets[0],ast.Name) and n.targets[0].id in ('INPUT','FLAGS')}
def expected(slug,source,label):
    domain=inputs(source); values=domain['INPUT']; groups=[values[i:i+4] for i in range(0,len(values),4)]
    if slug.endswith('hierarchical-reduction'):
        partials=[sum(g) for g in groups];out=[sum(partials)]
        if label=='guided-negative':out=[partials[0]]
        if label=='wrong':out=[out[0]+1]
        arrays={'partials':partials,'out':out}
    else:
        flags=domain['FLAGS'];chunks=[flags[i:i+4] for i in range(0,len(flags),4)]
        local=[sum(chunk[:i+1]) for chunk in chunks for i in range(len(chunk))]
        totals=[sum(chunk) for chunk in chunks]
        prefix=[sum(flags[:i+1]) for i in range(len(flags))]
        if label=='guided-negative':prefix=prefix[:4]+[-9999]*(len(flags)-4)
        if label=='wrong':prefix=[v+1 for v in prefix]
        out=[-9999]*len(values)
        for v,f,rank in zip(values,flags,prefix):
            if f==1 and 0<rank<=len(values):out[rank-1]=v
        arrays={'local':local,'totals':totals,'prefix':prefix,'out':out}
    if label=='blank':arrays={k:[-9999]*len(v) for k,v in arrays.items()}
    fields={}
    for name,vals in arrays.items():
        primary=name=='out' and slug.endswith('hierarchical-reduction')
        fields[name]=vals;fields['shape' if primary else name+'_shape']=[len(vals)];fields['dtype' if primary else name+'_dtype']='int32'
    return fields,arrays,len(groups)
def verify(r,label):
    result=r['result'];source=result['source'];slug=r['slug']
    assert result['runId']==result['launchReport']['runId']
    assert result['runId']!=r['previousId']
    assert result['status']==r['visibleStatus']=='Ran in GPGPU-Sim.'
    assert result['output']==r['visibleOutput'] and not result['error']
    if 'fixture' in r:assert result['caseId']==r['fixture']
    fields={}
    for line in result['output'].splitlines():
        key,value=line.split(' = ',1);assert key not in fields
        fields[key]=value if key.endswith('dtype') else json.loads(value)
    want,arrays,blocks=expected(slug,source,label)
    assert fields==want,(slug,label,fields,want)
    names=['block_sum','combine'] if slug.endswith('hierarchical-reduction') else ['local_scan','fixup','scatter']
    launches=result['launchReport']['launches'];assert len(launches)==len(names)
    for i,(kernel,launch) in enumerate(zip(names,launches)):
        grid=[1,1,1] if kernel=='combine' else [blocks,1,1]
        block=[1,1,1] if kernel=='combine' else [4,1,1]
        assert launch['kernel']==kernel and launch['ordinal']==i+1 and launch['grid']==grid and launch['block']==block and launch['totalThreads']==grid[0]*block[0]
    if 'assessment' in r:
        assert r['assessment']['fields']==fields
        assert r['assessment']['passed']==(label in ('worked','staged-reference','independent-correct'))
    print(slug,r.get('fixture',result['caseId']),label,result['runId'],sum(map(len,arrays.values())),'integers',len(launches),'launches')
    return sum(map(len,arrays.values())),len(launches)
stats=[verify(r,r['label']) for r in runs]+[verify(r,'worked') for r in offline]
for r in runs:
    key=r['slug']+'--'+r['fixture']+'--'+r['label']
    src=(root/(key+'.py')).read_bytes();nbraw=(root/(key+'.ipynb')).read_bytes()
    book=nbformat.reads(nbraw.decode(),as_version=4);nbformat.validate(book)
    assert src.decode()==book.cells[-1].source==r['result']['source']
    assert sha(src)==r['sourceSha256']==r['notebookSourceSha256'] and sha(nbraw)==r['notebookFileSha256']
    compile(src,key+'.py','exec')
    assert book.metadata.cuda_lab.case==r['fixture']
for p in root.glob('*--revisited.ipynb'):
    book=nbformat.read(p,as_version=4);nbformat.validate(book)
    assert book.cells[-1].source==p.with_suffix('.py').read_text()
    compile(book.cells[-1].source,p.name,'exec')
ids=[r['result']['runId'] for r in runs+offline]
assert len(ids)==len(set(ids))==22
assert len(runs)==20 and len(offline)==2
assert len(geometry)==32 and all(g['scrollWidth']==g['viewport'] and 0<=g['editorToRun']<=44 for g in geometry)
nav=get('navigation.json');offline_nav=get('offline-navigation.json')
assert len(nav)==56 and len(offline_nav)==28
assert len({x['slug'] for x in nav})==len({x['slug'] for x in offline_nav})==7
prescribed=[i for i,r in enumerate(runs) if r['label'] in ('worked','guided-negative','staged-reference')]
assert len(prescribed)==8
summary={'primary_runs':20,'offline_runs':2,'actual_run_ids':len(ids),'actual_printed_array_values':sum(x[0] for x in stats),'actual_launches':sum(x[1] for x in stats),'prescribed_cases':len(prescribed),'prescribed_values':sum(stats[i][0] for i in prescribed),'prescribed_launches':sum(stats[i][1] for i in prescribed),'distinct_submitted_sources':len({r['sourceSha256'] for r in runs}),'direct_export_pairs':len(runs),'revisited_export_pairs':len(list(root.glob('*--revisited.ipynb'))),'geometry_records':len(geometry),'max_editor_to_run_css_px':max(g['editorToRun'] for g in geometry),'max_root_overflow_css_px':max(g['scrollWidth']-g['viewport'] for g in geometry),'online_navigation_journeys':len(nav),'offline_navigation_journeys':len(offline_nav),'static_rejections':len(get('admission-rejections.json')),'screenshots':len(list(root.glob('*.jpg')))}
print(json.dumps(summary,indent=2));(root/'summary.json').write_text(json.dumps(summary,indent=2)+'\n')
