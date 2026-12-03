from pathlib import Path
import sys
p = Path(sys.argv[1])
s = (p / "original.py").read_text()
begin = "    # LEARNER_BODY_BEGIN\n"
end = "    # LEARNER_BODY_END\n"
assert s.count(begin) == s.count(end) == 1
body = """    t = cuda.grid(1)
    if t < m*(w+1):
        row = t//(w+1)
        col = t%(w+1)
        if col == 0:
            out[row,col] = pos[row]
            out[row,col+w+1] = data[row,0]+10*data[m+n-1,0]+100*data[m+2*n-1,w-1]
        elif col == 1:
            count = 0
            total = 0.0
            for j in range(n):
                if j <= pos[row]:
                    count += 1
                    for z in range(d):
                        total += data[row,z]*data[m+j,z]
            out[row,col] = count
            out[row,col+w+1] = total/scale_divisor
        else:
            out[row,col] = math.exp(float32(data[m+1,0]-data[m+n-1,0]))
            out[row,col+w+1] = math.exp(float32(data[row,0]-data[m+1,0]))
"""
prefix, rest = s.split(begin)
_, suffix = rest.split(end)
s = prefix + begin + body + end + suffix
old = "np.full((M,W+1),-9999,dtype=np.float32)"
assert s.count(old) == 1
s = s.replace(old, "np.full((M,2*(W+1)),-9999,dtype=np.float32)")
compile(s, "diagnostic.py", "exec")
(p / "diagnostic.py").write_text(s)
