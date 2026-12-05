#!/usr/bin/env python3
"""Prepare exact published #152 release and retained #119 release replay.

Run only after the orchestrator verifies guarded merge and exact Pages deployment.
No browser, repo writes or GitHub API/credentials. All requests are public GETs.
"""
import argparse, concurrent.futures, hashlib, json, pathlib, re, subprocess, sys

ROOT='https://snowch.github.io/cuda-python-lab/'
PRIOR_ID='e346e9ae9804c838af6b8c5019086084176e8d4992a5e9c5257dfb08521f10eb'
PRIOR_COMMIT='c27fe3a995ff20ca8b6aabb20259f3914d557bad'
CANDIDATE_COMMIT='200c7a5539a7820b3c8ba6879ee04b9e1422c8ad'
OUT=pathlib.Path(__file__).resolve().parent
CANDIDATE=OUT/'reference-candidate-manifest.json'

def get(url):
    return subprocess.check_output(['curl','-fLsS','--retry','2','--max-time','90',url])

def digest(value):
    return hashlib.sha256(value).hexdigest()

def write_json(path, value):
    path.write_text(json.dumps(value,indent=2)+'\n')

def load_manifest(data):
    m=json.loads(data)
    assert m['schema']==1 and re.fullmatch(r'[a-f0-9]{64}',m['id'])
    assert re.fullmatch(r'[a-f0-9]{40}',m['commit'])
    assert m['date'] and re.fullmatch(r'\d{4}-\d{2}-\d{2}',m['date'])
    files=m['files']
    assert len(files)==250 and sum(f['bytes'] for f in files)==m['bytes']
    assert len({f['path'] for f in files})==len(files)
    for f in files:
        assert re.fullmatch(r'(?:[A-Za-z0-9_-]+/)*[A-Za-z0-9_.-]+',f['path'])
        assert not set(f['path'].split('/')) & {'.','..'}
        assert not f['path'].startswith('releases/') and f['path'] not in ('release.json','sw.js')
        assert isinstance(f['bytes'],int) and f['bytes']>=0 and re.fullmatch(r'[a-f0-9]{64}',f['sha256'])
    return m

def substantive(m):
    return {k:m[k] for k in ('schema','id','commit','date','bytes','files')}

def verify_bytes(b,f):
    assert len(b)==f['bytes'],(f['path'],len(b),f['bytes'])
    assert digest(b)==f['sha256'],(f['path'],digest(b),f['sha256'])

def verify_release(m, root_check):
    target=OUT/'releases'/m['id']; target.mkdir(parents=True,exist_ok=True)
    def verify(f):
        p=target/f['path']; p.parent.mkdir(parents=True,exist_ok=True)
        b=get(ROOT+'releases/'+m['id']+'/'+f['path']);verify_bytes(b,f);p.write_bytes(b)
        if root_check:
            b=get(ROOT+f['path']);verify_bytes(b,f)
        return {**f,'immutable':True,'root':root_check}
    with concurrent.futures.ThreadPoolExecutor(max_workers=4) as pool:
        rows=[]
        for r in pool.map(verify,m['files']):
            rows.append(r);print(json.dumps({'release':m['id'],**r}),flush=True)
    print(f"PASS {len(rows)} files {m['bytes']} bytes; commit {m['commit']}; root_check={root_check}",flush=True)
    return rows

def normalize_identity(html,manifest):
    # Generated HTML pins release ID and includes hidden clean-build commit/date
    # (no learner-visible content variation). Normalize precisely those fields.
    return html.replace(manifest['id'].encode(),b'RELEASE_ID').replace(manifest['commit'].encode(),b'COMMIT_ID').replace(manifest['commit'][:7].encode(),b'SHORT_COMMIT').replace((' · '+manifest['date']+'</span>').encode(),' · BUILD_DATE</span>'.encode())

def main():
    parser=argparse.ArgumentParser()
    parser.add_argument('--commit',required=True,help='Exact guarded merge commit SHA, not PR head')
    parser.add_argument('--release',help='Optional already-observed exact release ID')
    args=parser.parse_args()
    assert re.fullmatch(r'[a-f0-9]{40}',args.commit)
    root_bytes=get(ROOT+'release.json')
    current=load_manifest(root_bytes)
    assert current['commit']==args.commit,(current['commit'],args.commit)
    if args.release: assert current['id']==args.release,(current['id'],args.release)
    assert current['id']!=PRIOR_ID and PRIOR_ID in current.get('retainedReleases',[]),current.get('retainedReleases')
    write_json(OUT/'root-release-first.json',current)
    immutable_bytes=get(ROOT+'releases/'+current['id']+'/release.json')
    immutable=load_manifest(immutable_bytes)
    assert substantive(immutable)==substantive(current)
    (OUT/f'release-{current["id"]}.json').write_bytes(immutable_bytes)
    prior_bytes=get(ROOT+'releases/'+PRIOR_ID+'/release.json')
    prior=load_manifest(prior_bytes)
    assert prior['id']==PRIOR_ID and prior['commit']==PRIOR_COMMIT
    archived_prior=load_manifest((OUT/'reference-prior-manifest.json').read_bytes())
    assert substantive(prior)==substantive(archived_prior),'retained prior does not equal previously accepted publication'
    (OUT/f'release-{PRIOR_ID}.json').write_bytes(prior_bytes)

    candidate=load_manifest(CANDIDATE.read_bytes())
    assert candidate['commit']==CANDIDATE_COMMIT
    oldfiles={f['path']:f for f in candidate['files']}
    newfiles={f['path']:f for f in current['files']}
    assert oldfiles.keys()==newfiles.keys()
    changed=[k for k in oldfiles if oldfiles[k]!=newfiles[k]]
    # Local candidate vs Pages clean checkout: build identity and notice path
    # can legitimately differ, but executable/lesson/runtime assets may not.
    assert set(changed)<= {'index.html','editor.LICENSE.txt'},changed
    print('Candidate asset equivalence except generated version identity/license:',changed,flush=True)
    prior_files={f['path']:f for f in prior['files']}
    runtime_files=[k for k in prior_files if k.startswith('runtime/') or k in ('wasm-compiler.mjs','gpgpu-device.mjs','runner_host.py','run-worker.mjs','compile_kernel.py','wasm-numba.py')]
    assert len(runtime_files)>6
    assert all(prior_files[k]==newfiles[k] for k in runtime_files),'#152 only qualified source-level workaround, no compiler/simulator/runtime change allowed'
    print('Prior compiler/simulator/runtime asset digests unchanged:',runtime_files,flush=True)
    rows=verify_release(current,True)
    prior_rows=verify_release(prior,False)
    current_dir=OUT/'releases'/current['id']; prior_dir=OUT/'releases'/PRIOR_ID
    (current_dir/'release.json').write_bytes(immutable_bytes)
    (prior_dir/'release.json').write_bytes(prior_bytes)
    candidate_index=(OUT/'reference-candidate-index.html').read_bytes()
    verify_bytes(candidate_index,oldfiles['index.html'])
    assert normalize_identity(candidate_index,candidate)==normalize_identity((current_dir/'index.html').read_bytes(),current), 'unexpected non-identity HTML delta'
    index_equivalent=True
    assert current_dir.joinpath('index.html').read_bytes().find(current['id'].encode())>=0
    worker=get(ROOT+'sw.js')
    prior_worker=(OUT/'reference-prior-worker.js').read_bytes()
    assert worker==prior_worker,'#152 did not change service worker; investigate unexpected worker delta'
    (OUT/'sw-prior.js').write_bytes(prior_worker)
    (OUT/'sw-current.js').write_bytes(worker)
    final_root_bytes=get(ROOT+'release.json')
    assert load_manifest(final_root_bytes)==current,'publication changed during validation; preserve failure and rerun against exact new merge only'
    (OUT/'root-release-final.json').write_bytes(final_root_bytes)
    for name,release,manifest_bytes in [('prior',prior,prior_bytes),('current',current,root_bytes)]:
        # Replay exact pinned immutable assets (not rebuilt files). Serve
        # local root current manifest, worker and both immutable release trees.
        replay=OUT/'replay'/name
        replay.mkdir(parents=True,exist_ok=True)
        (replay/'release.json').write_bytes(manifest_bytes)
        for f in release['files']:
            top=f['path'].split('/')[0]
            link=replay/top
            destination=OUT/'releases'/release['id']/top
            if link.is_symlink(): assert link.resolve()==destination.resolve()
            elif not link.exists(): link.symlink_to(destination,target_is_directory=destination.is_dir())
            else: raise RuntimeError(f'unexpected replay path: {link}')
        for label,target in [('releases',OUT/'releases'),('sw.js',OUT/('sw-'+name+'.js'))]:
            link=replay/label
            if link.is_symlink(): assert link.resolve()==target.resolve()
            elif not link.exists(): link.symlink_to(target,target_is_directory=target.is_dir())
            else: raise RuntimeError(f'unexpected replay path: {link}')
    info={'root':ROOT,'expectedCommit':args.commit,'id':current['id'],'priorId':PRIOR_ID,'priorCommit':PRIOR_COMMIT,'candidateCommit':CANDIDATE_COMMIT,
          'retainedReleases':current.get('retainedReleases'),'currentAssets':rows,'priorAssets':prior_rows,'candidateMatchingAssets':len(oldfiles)-len(changed),'candidateAssetDifferences':{k:{'candidate':oldfiles[k],'published':newfiles[k]} for k in changed},
          'normalizedCandidateIndexEquivalent':index_equivalent,'priorRuntimeUnchanged':runtime_files,'workerSha256':digest(worker),'rootManifestStable':True}
    write_json(OUT/'prepared.json',info)
    print('Prepared exact release '+current['id']+' @ '+args.commit+' retained prior '+PRIOR_ID,flush=True)

if __name__=='__main__':main()
