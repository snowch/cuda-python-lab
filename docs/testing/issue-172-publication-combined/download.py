import concurrent.futures, hashlib, json, pathlib, subprocess, sys, time
base='https://snowch.github.io/cuda-python-lab'
out=pathlib.Path(__file__).parent
id=sys.argv[1]
root_check='--root' in sys.argv
manifest=out/f'release-{id}.json'
if not manifest.exists(): subprocess.run(['curl','-fLsS','--retry','4','--max-time','90',f'{base}/releases/{id}/release.json','-o',str(manifest)],check=True)
data=json.loads(manifest.read_text())
target=out/'releases'/id; target.mkdir(parents=True,exist_ok=True)
(target/'release.json').write_bytes(manifest.read_bytes())
def verify(f):
 p=target/f['path']; p.parent.mkdir(parents=True,exist_ok=True)
 if not p.exists() or p.stat().st_size!=f['bytes'] or hashlib.sha256(p.read_bytes()).hexdigest()!=f['sha256']:
  subprocess.run(['curl','-fLsS','--retry','3','--max-time','90',f'{base}/releases/{id}/{f["path"]}','-o',str(p)],check=True)
 def verify_bytes(b):
  assert len(b)==f['bytes'],(f['path'],len(b),f['bytes'])
  assert hashlib.sha256(b).hexdigest()==f['sha256'],f['path']
 verify_bytes(p.read_bytes())
 if root_check:
  b=subprocess.check_output(['curl','-fLsS','--retry','3','--max-time','90',f'{base}/{f["path"]}'])
  verify_bytes(b)
 return f['path'],f['bytes'],f['sha256']
with concurrent.futures.ThreadPoolExecutor(max_workers=4) as pool:
 for k,r in enumerate(pool.map(verify,data['files'])):
  print(*r,flush=True)
print(f'PASS {len(data["files"])} files {data["bytes"]} bytes; commit {data["commit"]}; immutable release {id}; root_check={root_check}',flush=True)
