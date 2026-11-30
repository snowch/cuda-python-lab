# Validate raw simulator output; no fallback values or fabricated measurements.
import re, sys, pathlib
text=pathlib.Path(sys.argv[1]).read_text(errors="replace")
def exactly(pattern):
    found=re.findall(pattern,text,re.M)
    if len(found)!=1: raise SystemExit("Expected exactly one "+pattern+"; got "+str(found))
    return found[0]
uid, done, cycles, ticks=map(int,exactly(r"^GATE2_COMPLETION expected_uid=(\d+) actual_uid=(\d+) cycles=(\d+) ticks=(\d+)$"))
reported=int(exactly(r"^gpu_sim_cycle\s*=\s*(\d+)\s*$"))
out=list(map(int,exactly(r"^GATE2_OUTPUT((?: \d+){32})$").split()))
assert uid==done>0 and cycles==reported>0 and 0<ticks<=100000
assert out==[2*(i+1) for i in range(32)]
exactly(r"^GATE2_PASS$")
assert "GATE2_FAIL" not in text and "Performing Functional Simulation" not in text
print(f"verified uid={uid}, grid cycles={cycles}, 32/32 outputs, event-loop iterations={ticks}")
