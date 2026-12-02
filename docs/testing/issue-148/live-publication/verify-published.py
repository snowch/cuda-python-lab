import concurrent.futures, hashlib,json,os,shutil,urllib.request
from pathlib import Path
base='https://snowch.github.io/cuda-python-lab/'
ev=Path('/tmp/148-live-publication'); prior=Path('/tmp/144-live-published'); dest=Path('/tmp/148-live-published')
m=json.loads((ev/'release.json').read_text()); old=json.loads((prior/'release.json').read_text())
root=dest/'releases'/m['id']; oldroot=prior/'releases'/old['id']
root.mkdir(parents=True,exist_ok=True)
for f in ('release.json','index.html','sw.js'):shutil.copyfile(ev/f,dest/f)
shutil.copyfile(ev/'release.json',root/'release.json')
def one(f):
    path=f['path']; url=base+'releases/'+m['id']+'/'+path
    with urllib.request.urlopen(url, timeout=45) as r:
        data=r.read(); status=r.status
    digest=hashlib.sha256(data).hexdigest()
    assert status==200 and len(data)==f['bytes'] and digest==f['sha256'],(path,status,len(data),digest,f)
    target=root/path;target.parent.mkdir(parents=True,exist_ok=True)
    existing=oldroot/path
    if existing.exists() and existing.stat().st_size==len(data) and hashlib.sha256(existing.read_bytes()).hexdigest()==digest:
        os.link(existing,target)
    else:target.write_bytes(data)
    return {'path':path,'url':url,'status':status,'bytes':len(data),'sha256':digest}
with concurrent.futures.ThreadPoolExecutor(max_workers=6) as ex:
    rows=list(ex.map(one,m['files']))
assert sum(r['bytes'] for r in rows)==m['bytes']
(ev/'verified-assets.json').write_text(json.dumps({'release':m['id'],'commit':m['commit'],'count':len(rows),'bytes':m['bytes'],'assets':rows},indent=2)+'\n')
print('Verified',len(rows),'actual public responses',sum(r['bytes'] for r in rows),'bytes; current published copy reconstructed')
