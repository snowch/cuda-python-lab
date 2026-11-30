"""Prepare exact source variants and verify completed comparative runs."""
import json
import pathlib
import re
import struct
import sys

mode, folder = sys.argv[1:3]
folder = pathlib.Path(folder)
cases = {"contiguous": 1, "strided": 32}
if mode == "prepare":
    source = pathlib.Path(sys.argv[3]).read_text()
    needle = "mul.lo.u32 %r4, %r3, %r1;"
    if source.count(needle) != 1:
        raise SystemExit("expected one address expression")
    header = []
    for case, stride in cases.items():
        edited = source.replace(needle, f"mul.lo.u32 %r4, %r3, {stride};")
        (folder / f"{case}.ptx").write_text(edited)
        header.append(f'static const char {case}_ptx[] = R"PTX({edited})PTX";\n')
    (folder / "gate3-variants.h").write_text("".join(header))
    (folder / "input-u32le.bin").write_bytes(struct.pack("<3072I", *range(1, 3073)))
    sys.exit(0)

if mode != "verify":
    raise SystemExit("unknown mode")
backend, case, repeat = sys.argv[3:6]
raw = (folder / f"{backend}-{case}-{repeat}.log").read_text(errors="replace")
def exactly(pattern):
    found = re.findall(pattern, raw, re.M)
    if len(found) != 1:
        raise SystemExit(f"Expected exactly one {pattern}; got {found}")
    return found[0]
uid, done, cycles, ticks = map(int, exactly(r"^GATE3_COMPLETION expected_uid=(\d+) actual_uid=(\d+) cycles=(\d+) ticks=(\d+)$"))
reported = int(exactly(r"^gpu_sim_cycle\s*=\s*(\d+)\s*$"))
insn = int(exactly(r"^gpu_sim_insn\s*=\s*(\d+)\s*$"))
out = list(map(int, exactly(r"^GATE3_OUTPUT((?: \d+){32})$").split()))
stride = cases[case]
inp = struct.unpack("<3072I", (folder / "input-u32le.bin").read_bytes())
expected = [inp[i*stride] + inp[2048+i*stride] for i in range(32)]
if exactly(r"^GATE3_CASE (\w+)$") != case or uid != done or uid <= 0 or cycles != reported or cycles <= 0 or not 0 < ticks <= 100000 or insn <= 0 or out != expected:
    raise SystemExit("completion, counter or independent output oracle mismatch")
exactly(r"^GATE3_PASS$")
if "GATE3_FAIL" in raw or "Performing Functional Simulation" in raw:
    raise SystemExit("invalid timing run")
# Retain matching raw lines, not inferred transactions or invented counter names.
# Exact semantics and numeric extraction require inspecting pinned implementation.
candidates = [line for line in raw.splitlines() if re.search(r"cache|L1|L2|dram|stall|mem_fetch|mem_req", line, re.I)]
record = dict(backend=backend, case=case, repeat=int(repeat), uid=uid, cycles=cycles, ticks=ticks, gpu_sim_insn=insn, outputs=out, raw_candidate_lines=candidates)
(folder / f"{backend}-{case}-{repeat}.json").write_text(json.dumps(record, indent=2)+"\n")
print(f"verified {backend} {case} repeat={repeat}, uid={uid}, cycles={cycles}, insns={insn}, ticks={ticks}, 32/32 outputs")
