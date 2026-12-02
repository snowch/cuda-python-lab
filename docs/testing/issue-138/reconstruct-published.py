# Reconstruct a verified previously published release without a second 57 MB
# transfer: link locally rebuilt byte-identical files, fetch only differences.
import hashlib,json,pathlib,os,urllib.request
a=pathlib.Path('/tmp/138-old-dist'); target=pathlib.Path('/tmp/138-published')
data=json.load(open(a/'release.json')); manifest=pathlib.Path('/tmp/138-evidence/published-release-now.json'); pub=json.load(open(manifest))
old={f['path']:f for f in data['files']}
base='https://snowch.github.io/cuda-python-lab/'
dest=target/'releases'/pub['id']; dest.mkdir(parents=True,exist_ok=True)
for f in pub['files']:
    path=f['path']; target_path=dest/path; target_path.parent.mkdir(parents=True,exist_ok=True)
    if old.get(path)==f:
        source=a/'releases'/data['id']/path
        os.link(source,target_path)
        provenance='local byte-identical'
    else:
        with urllib.request.urlopen(base+'releases/'+pub['id']+'/'+path,timeout=30) as r:
            target_path.write_bytes(r.read())
        provenance='published fetch'
    content=target_path.read_bytes()
    assert len(content)==f['bytes'] and hashlib.sha256(content).hexdigest()==f['sha256'],path
    print(path,provenance,f['sha256'])
(dest/'release.json').write_bytes(manifest.read_bytes())
(target/'release.json').write_bytes(manifest.read_bytes())
os.link(dest/'index.html',target/'index.html')
with urllib.request.urlopen(base+'sw.js?verification=138',timeout=30) as r:
    (target/'sw.js').write_bytes(r.read())
print('sw.js SHA-256',hashlib.sha256((target/'sw.js').read_bytes()).hexdigest())
print('Verified all',len(pub['files']),'manifest entries; commit',pub['commit'],'release id',pub['id'])
