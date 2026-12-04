#!/usr/bin/env python3
"""Independent materialized softmax CPU reference, not GPU evidence.
Finite fixtures: use double math, max shift and math.fsum; round each element once to FP32.
Mask precedes score; all-masked returns zero vector and marker 0. NaN/Inf are outside
authored attention/KV input contract: do not silently admit or fabricate an answer.
For known intentional wrong numerator rescale compute that different recurrence independently,
never use as correctness oracle.
"""
import json, math, struct, pathlib
root=pathlib.Path(__file__).parent
f32=lambda x:struct.unpack('<f',struct.pack('<f',x))[0]
def materialize(q, k, v, scale, mask):
    if not all(math.isfinite(x) for row in [q,*k,*v] for x in row): raise ValueError("NaN/Inf outside finite authored fixture")
    inds=[i for i, use in enumerate(mask) if use]
    if not inds: return [0.0]*len(v[0]),0
    scores=[math.fsum(a*b for a,b in zip(q,k[i]))*scale for i in inds]
    max_score=max(scores)
    weights=[math.exp(s-max_score) for s in scores]
    denominator=math.fsum(weights)
    return [f32(math.fsum(w*v[i][j] for w,i in zip(weights,inds))/denominator) for j in range(len(v[0]))],1

def wrong_numerator(q,k,v,scale,mask):
    max_score=None; denominator=0.0; numerator=[0.0]*len(v[0])
    for i,use in enumerate(mask):
        if not use:continue
        score=math.fsum(a*b for a,b in zip(q,k[i]))*scale
        newmax=score if max_score is None else max(score,max_score)
        factor=0.0 if max_score is None else math.exp(max_score-newmax)
        weight=math.exp(score-newmax)
        denominator=denominator*factor+weight
        # Intentionally defective: old numerator not multiplied by factor.
        numerator=[old+weight*x for old,x in zip(numerator,v[i])]
        max_score=newmax
    return [f32(x/denominator) if denominator else 0.0 for x in numerator],int(denominator!=0)
out={}
for f in json.loads((root/'fixtures.json').read_text()):
    if f['lab']=='attention':
        def compute(wrong=False):
            return [x+[marker] for q,pos in zip(f['q'],f['pos']) for x,marker in [(wrong_numerator if wrong else materialize)(q,f['k'],f['v'],f['scale'],[j<=pos for j in range(len(f['k']))])]]
    else:
        def compute(wrong=False):
            groups=[h%f['kvHeads'] if wrong else h//(f['qHeads']//f['kvHeads']) for h in range(f['qHeads'])]
            return [materialize(q,f['k'][g],f['v'][g],f['scale'],[True]*f['length'])[0] for q,g in zip(f['q'],groups)]
    correct=compute()
    observed=compute(f.get('counterexample',False))
    out[f['lab']+'--'+f['id']]={'oracle':correct,'expected_actual':observed,'shape':[len(correct),len(correct[0])],'dtype':'float32','atol':2e-5,'rtol':2e-5}
(root/'oracle.json').write_text(json.dumps(out,indent=2)+'\n')
print(json.dumps(out,indent=2))
