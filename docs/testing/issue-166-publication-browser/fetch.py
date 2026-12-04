import pathlib,json,urllib.request,hashlib,concurrent.futures
base='https://snowch.github.io/cuda-python-lab/'
def get(p):
 with urllib.request.urlopen(base+p,timeout=60) as r: return r.read()
current=json.load(open('current.json'))
for name,rid in [('prior',current['retainedReleases'][1]),('current',current['id'])]:
 prefix='releases/'+rid+'/'
 raw=get(prefix+'release.json'); m=json.loads(raw); pathlib.Path(name+'.json').write_bytes(raw)
 root=pathlib.Path('/workspace/reconstructed')/name
 def save(p,b):
  dest=root/p;dest.parent.mkdir(parents=True,exist_ok=True);dest.write_bytes(b)
 def dl(f):
  b=get(prefix+f['path']);assert len(b)==f['bytes'] and hashlib.sha256(b).hexdigest()==f['sha256'], f['path']
  save(prefix+f['path'],b);save(f['path'],b)
  print(name,f['path'],f['sha256'],flush=True)
 with concurrent.futures.ThreadPoolExecutor(max_workers=8) as e: list(e.map(dl,m['files']))
 save('release.json',raw);save(prefix+'release.json',raw);save('sw.js',get('sw.js'))
 print(name,m['id'],m['commit'],len(m['files']),flush=True)
