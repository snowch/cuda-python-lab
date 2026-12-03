import concurrent.futures, hashlib, json, os, pathlib, urllib.request, datetime
from urllib.parse import quote
root='https://snowch.github.io/cuda-python-lab/'
base=pathlib.Path('/dev/shm/cuda153-public')
ev=pathlib.Path('/tmp/153-public-a')
def get(url):
    with urllib.request.urlopen(url,timeout=45) as r: return r.read(),r.status
current_raw,status=get(root+'release.json'); current=json.loads(current_raw)
assert current['commit']=='6752190135fdb2f0986ad223361f7161dd88de8e'
assert current['retainedReleases'][0]=='9ee3fe79a7e5884402a5224674ad2b9d8dcd9ded0caaab8c554a561ae3eac3f6'
old_id=current['retainedReleases'][0]; old_raw,status=get(root+'releases/'+old_id+'/release.json'); old=json.loads(old_raw)
assert old['commit']=='87acefd55ee699cb7fe431b2c76307744f3fa000'
worker,status=get(root+'sw.js'); assert worker==pathlib.Path('/tmp/148-live-published/sw.js').read_bytes(), 'worker differs from previously downloaded verified public release'
(ev/'worker.sha256').write_text(hashlib.sha256(worker).hexdigest()+'  public sw.js (also matches preserved prior public worker)\n')
rows=[]
def fetch_one(job):
    name,manifest,f=job
    rel='releases/'+manifest['id']+'/'+f['path']; url=root+quote(rel,safe='/')
    value,status=get(url); sha=hashlib.sha256(value).hexdigest(); assert len(value)==f['bytes'] and sha==f['sha256'], url
    path=base/name/rel; path.parent.mkdir(parents=True,exist_ok=True); path.write_bytes(value)
    return dict(release=name,url=url,status=status,bytes=len(value),sha256=sha)
jobs=[(name,m,f) for name,m in [('old',old),('current',current)] for f in m['files']]
with concurrent.futures.ThreadPoolExecutor(max_workers=8) as pool:
    for rec in pool.map(fetch_one,jobs): rows.append(rec)
for name,m,raw in [('old',old,old_raw),('current',current,current_raw)]:
    dest=base/name; inner=dest/'releases'/m['id']; (inner/'release.json').write_bytes(raw); (dest/'release.json').write_bytes(raw); (dest/'index.html').write_bytes((inner/'index.html').read_bytes()); (dest/'sw.js').write_bytes(worker)
    (ev/(name+'-release.json')).write_bytes(raw)
assert get(root+'index.html')[0]==(base/'current'/'index.html').read_bytes()
assert get(root+'release.json')[0]==current_raw
(ev/'asset-checks.json').write_text(json.dumps(rows,indent=2)); print('verified from public HTTPS',datetime.datetime.now(datetime.timezone.utc),len(rows),'assets',sum(r['bytes'] for r in rows),'bytes', 'old',old['id'],'current',current['id'])
