import json,pathlib,urllib.request,concurrent.futures,time
base='https://snowch.github.io/cuda-python-lab/'
def download(item):
    rid,f=item
    url=base+'releases/'+rid+'/'+f
    target=pathlib.Path('/workspace/publication-replay/releases')/rid/f
    target.parent.mkdir(parents=True,exist_ok=True)
    for i in range(4):
        try:
            with urllib.request.urlopen(url,timeout=50) as r: data=r.read(); status=r.status
            target.write_bytes(data)
            return {'url':url,'status':status,'bytes':len(data),'attempt':i+1}
        except Exception as e:
            print(json.dumps({'url':url,'attempt':i+1,'error':str(e)}),flush=True);time.sleep(1)
    raise RuntimeError(url)
files=[]
for release in ['prior','current']:
    r=json.load(open(release+'-release.json'))
    files.extend((r['id'],f) for f in ['release.json']+[x['path'] for x in r['files']])
with concurrent.futures.ThreadPoolExecutor(max_workers=12) as ex:
    for s in ex.map(download,files):print(json.dumps(s),flush=True)
