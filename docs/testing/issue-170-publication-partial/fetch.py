from pathlib import Path
import hashlib,json,urllib.request,concurrent.futures
base='https://snowch.github.io/cuda-python-lab/'
ev=Path('evidence'); root=Path('dist')
def get(url):
 with urllib.request.urlopen(url,timeout=75) as r:return r.read()
def digest(b):return hashlib.sha256(b).hexdigest()
def save(path,data):
 p=root/path;p.parent.mkdir(parents=True,exist_ok=True);p.write_bytes(data);return p
raw=get(base+'release.json?verify=20261204T1458');m=json.loads(raw);assert m['commit']=='9c3c566d47cd187d25f0a7cc9936da4d8661ffc0'
rid=m['id'];prefix='releases/'+rid+'/'
v=get(base+prefix+'release.json');assert json.loads(v)['files']==m['files'] and json.loads(v)['commit']==m['commit'];save('release.json',raw);save(prefix+'release.json',v)
for f in ['index.html','sw.js']:save(f,get(base+f))
evidence_root='https://raw.githubusercontent.com/snowch/cuda-python-lab/607d390d033305c999376ba8ebb20a015cd14dc8/docs/testing/issue-170/exact-head/'
c=json.loads(get(evidence_root+'candidate-release.json'));o=json.loads(get(evidence_root+'prior-release.json'));assert c['commit']=='e4728c62f568ed71a89027ee3dceac2625efdab6'
(ev/'candidate-release.json').write_text(json.dumps(c,indent=2));(ev/'prior-release.json').write_text(json.dumps(o,indent=2))
assert o['id'] in m['retainedReleases'];p=json.loads(get(base+'releases/'+o['id']+'/release.json'));assert p['files']==o['files'] and p['commit']==o['commit']
def verify(meta):
 prefix='releases/'+meta['id']+'/'
 def dl(f):
  dest=root/(prefix+f['path']); priorLocal=Path('/dev/shm/cuda166-public/dist')/(prefix+f['path']);
  if dest.exists():data=dest.read_bytes()
  elif priorLocal.exists():data=priorLocal.read_bytes()
  else:data=get(base+prefix+f['path']);save(prefix+f['path'],data)
  assert (digest(data),len(data))==(f['sha256'],f['bytes']),f['path'];return f
 assert len({f['path'] for f in meta['files']})==len(meta['files'])
 with concurrent.futures.ThreadPoolExecutor(max_workers=3) as pool: records=list(pool.map(dl,meta['files']))
 assert sum(f['bytes'] for f in records)==meta['bytes']
 return dict(commit=meta['commit'],id=meta['id'],files=len(records),bytes=meta['bytes'],allHashesVerified=True)
curr=verify(m);print('current',curr,flush=True)
prior=verify(p);print('prior',prior,flush=True)
a={f['path']:f['sha256'] for f in c['files']};b={f['path']:f['sha256'] for f in m['files']};diff=[{'path':k,'candidate':a.get(k),'published':b.get(k)} for k in sorted(set(a)|set(b)) if a.get(k)!=b.get(k)]
assert digest((root/'index.html').read_bytes())==b['index.html']
i=(root/'index.html').read_text()
for k in ['id','commit','date']:i=i.replace(m[k],c[k])
i=i.replace(m['commit'][:7],c['commit'][:7]);n=digest(i.encode())
s=dict(base=base,current=curr,prior=prior,candidateCommit=c['commit'],candidateFileCount=len(a),matchingFiles=len(set(a)&set(b))-sum(x['path'] in a and x['path'] in b for x in diff),differences=diff,indexNormalizedMatchesCandidate=n==a['index.html'],normalizedIndexSHA256=n,rootIndexMatches=True,rootSwSHA256=digest((root/'sw.js').read_bytes()),currentManifest=m,priorManifest=p)
(ev/'publication.json').write_text(json.dumps(s,indent=2)+'\n');print('differences',diff,'normalized matches',n==a['index.html'],flush=True)
