from pathlib import Path
import hashlib,json,urllib.request,concurrent.futures,time
base='https://snowch.github.io/cuda-python-lab/'
root=Path('/dev/shm/cuda157-live/dist');ev=Path('/dev/shm/cuda157-live/evidence')
def get(path):
    with urllib.request.urlopen(base+path,timeout=75) as r:
        return r.read()
def write(path,data):
    target=root/path;target.parent.mkdir(parents=True,exist_ok=True);target.write_bytes(data)
    return target
raw=get('release.json?verify=20261203T1904');m=json.loads(raw);assert m['commit']=='5e253ae902b97980261f11c3966c3f8e7b207497'
write('release.json',raw);rid=m['id'];prefix='releases/'+rid+'/'
version=get(prefix+'release.json');assert json.loads(version)['id']==rid;assert json.loads(version)['files']==m['files'];write(prefix+'release.json',version)
for file in ['index.html','sw.js']:write(file,get(file))
def download(f):
    path=f['path'];d=get(prefix+path)
    digest=hashlib.sha256(d).hexdigest();assert (digest,len(d))==(f['sha256'],f['bytes']),path
    p=write(prefix+path,d)
    # Alias for imports used by the existing acceptance harness, not served in browser routes.
    alias=root/path
    if path not in ('index.html',):
        alias.parent.mkdir(parents=True,exist_ok=True);alias.hardlink_to(p)
    return f
with concurrent.futures.ThreadPoolExecutor(max_workers=8) as pool: records=list(pool.map(download,m['files']))
assert hashlib.sha256((root/'index.html').read_bytes()).hexdigest()==next(x['sha256'] for x in records if x['path']=='index.html')
assert sum(x['bytes'] for x in records)==m['bytes']
old=Path('/dev/shm/cuda153-public/current');o=json.loads((old/'release.json').read_bytes()); assert o['id'] in m['retainedReleases']; liveold=json.loads(get('releases/'+o['id']+'/release.json'))
assert o['files']==liveold['files'] and o['commit']==liveold['commit']
for x in o['files']:
    d=(old/'releases'/o['id']/x['path']).read_bytes();assert (hashlib.sha256(d).hexdigest(),len(d))==(x['sha256'],x['bytes']),x['path']
summary={'base':base,'verifiedCurrent':m,'verifiedPrevious':{'commit':o['commit'],'id':o['id'],'fileCount':len(o['files']),'bytes':o['bytes']},'verifiedCurrentFileCount':len(records),'rootIndexMatchesVersioned':True,'rootSwSha256':hashlib.sha256((root/'sw.js').read_bytes()).hexdigest(),'currentMetadataSha256':hashlib.sha256(raw).hexdigest()}
(ev/'publication-manifest.json').write_text(json.dumps(summary,indent=2))
print(json.dumps({k:v for k,v in summary.items() if k!='verifiedCurrent'}));print('Commit',m['commit'],'release',rid,'total',m['bytes'])
