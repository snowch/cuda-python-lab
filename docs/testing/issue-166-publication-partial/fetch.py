from pathlib import Path
import hashlib,json,urllib.request,concurrent.futures
base='https://snowch.github.io/cuda-python-lab/'
ev=Path('evidence'); root=Path('dist'); ev.mkdir(exist_ok=True)
def get(url): 
    with urllib.request.urlopen(url,timeout=75) as r: return r.read()
def digest(b): return hashlib.sha256(b).hexdigest()
def parse(b): return json.loads(b)
def get_release(rid): return parse(get(base+'releases/'+rid+'/release.json'))
def save(path, data):
    dest=root/path;dest.parent.mkdir(parents=True,exist_ok=True);dest.write_bytes(data)
    return dest
raw=get(base+'release.json?verify=20261204T1056'); m=parse(raw); assert m['commit']=='11528b67aa4b6571e679f76766fd6304147b0b32'
rid=m['id']; prefix='releases/'+rid+'/'
version=get(base+prefix+'release.json'); vm=parse(version); assert vm['id']==rid and vm['commit']==m['commit'] and vm['files']==m['files']
save('release.json',raw); save(prefix+'release.json',version)
for path in ['index.html','sw.js']: save(path,get(base+path))
def verify_release(meta, keep=True):
    prefix='releases/'+meta['id']+'/'
    def dl(f):
        d=get(base+prefix+f['path']); assert (digest(d),len(d))==(f['sha256'],f['bytes']),f['path']
        if keep: save(prefix+f['path'],d)
        return f
    assert len({f['path'] for f in meta['files']})==len(meta['files'])
    with concurrent.futures.ThreadPoolExecutor(max_workers=5) as pool: records=list(pool.map(dl,meta['files']))
    assert sum(r['bytes'] for r in records)==meta['bytes']
    return {'commit':meta['commit'],'id':meta['id'],'files':len(records),'bytes':meta['bytes'],'allHashesVerified':True}
evidence_root='https://raw.githubusercontent.com/snowch/cuda-python-lab/acadfc9a77cc107cf0d44e817a3df66c778dca5b/docs/testing/issue-166/exact-head/'
candidate_raw=get(evidence_root+'candidate-release.json');prior_raw=get(evidence_root+'prior-release.json'); candidate=parse(candidate_raw); prior=parse(prior_raw)
(ev/'candidate-release.json').write_bytes(candidate_raw);(ev/'prior-release.json').write_bytes(prior_raw)
assert candidate['commit']=='14b5a5a11690bec232c9aec27f962b3ea457c196'
retained=[get_release(i) for i in m['retainedReleases']]
assert {x['commit'] for x in retained}=={'c11f577d3ad2ec4eda47557dc8f53450ab8f2bab','e3aa6f3391bc91b5e9a4041b6e5b2d21b0f7b396'}
liveprior=next(x for x in retained if x['commit']=='e3aa6f3391bc91b5e9a4041b6e5b2d21b0f7b396')
jetsonmerge=next(x for x in retained if x['commit']=='c11f577d3ad2ec4eda47557dc8f53450ab8f2bab')
result=verify_release(m);print('current',result,flush=True)
previous=verify_release(liveprior);print('prior',previous,flush=True); initialJetson=verify_release(jetsonmerge,keep=False);print('initial Jetson',initialJetson,flush=True)
assert digest((root/'index.html').read_bytes())==next(f['sha256'] for f in m['files'] if f['path']=='index.html')
a={f['path']:f['sha256'] for f in candidate['files']};b={f['path']:f['sha256'] for f in m['files']};diff=[{'path':k,'candidate':a.get(k),'published':b.get(k)} for k in sorted(set(a)|set(b)) if a.get(k)!=b.get(k)]
s=dict(base=base,current=result,prior=previous,initialJetson=initialJetson,initialJetsonManifest=jetsonmerge,candidatePriorRetained=prior['id'] in m['retainedReleases'],candidateCommit=candidate['commit'],matchingFiles=len(set(a)&set(b))-sum(x['path'] in a and x['path'] in b for x in diff),candidateFileCount=len(a),differences=diff,rootIndexMatches=True,rootSwSHA256=digest((root/'sw.js').read_bytes()),currentMetadataSHA256=digest(raw),currentManifest=m,priorManifest=liveprior)
(ev/'publication.json').write_text(json.dumps(s,indent=2)+'\n'); print('candidate differences',diff,flush=True)
