"""Offline, opt-in Jetson evidence collector. Python 3.10+, standard library only."""
import argparse
import hashlib
import importlib.metadata as md
import json
import os
from pathlib import Path
import platform
import re
import shutil
import signal
import sqlite3
import subprocess
import sys
import time
from datetime import datetime, timezone

HERE = Path(__file__).resolve().parent
FILES = ("verify.py", "vector_add.py", "reference.cu", "device_probe.py")
TOOLS = ("nvcc", "cuda-gdb", "ncu", "nsys", "compute-sanitizer", "ptxas",
         "cuobjdump", "nvdisasm", "tegrastats", "nvpmodel", "jetson_clocks")
STAGES = ("preflight", "device", "native", "python-debug", "gdb", "ncu",
          "nsys", "sanitizer", "sanitizer-negative", "inspect", "telemetry", "cupti")
BASE = "314663526852e866e9c70062e9a734d3141f99af"
LOG_LIMIT = 1024 * 1024


def utc():
    return datetime.now(timezone.utc).isoformat()


def redact(value):
    # Do not dump the environment, home directory, serials or full device tree.
    for path, replacement in ((str(HERE), "<kit>"), (str(Path.home()), "<home>")):
        if path not in ("", "/"):
            value = value.replace(path, replacement)
    return re.sub(r"(?i)(serial(?: number)?\s*[:=]\s*)\S+", r"\1<redacted>", value)


def read_text(path):
    try:
        return redact(Path(path).read_bytes()[:8192].decode("utf-8", "replace").rstrip("\0\n"))
    except OSError:
        return None


def metadata():
    packages = {}
    for name in ("numba-cuda-mlir", "numba", "numba-cuda", "llvmlite", "numpy",
                 "cuda-python", "cuda-bindings", "cuda-core", "nvtx"):
        try:
            packages[name] = md.version(name)
        except md.PackageNotFoundError:
            packages[name] = None
    clocks = {}
    for path in sorted(Path("/sys/class/devfreq").glob("*gpu*/cur_freq")):
        clocks[str(path)] = read_text(path)
    for name in ("scaling_cur_freq", "scaling_max_freq"):
        path = Path("/sys/devices/system/cpu/cpu0/cpufreq") / name
        clocks[str(path)] = read_text(path)
    return {
        "model": read_text("/proc/device-tree/model"),
        "architecture": platform.machine(),
        "os": read_text("/etc/os-release"), "kernel": platform.release(),
        "l4t": read_text("/etc/nv_tegra_release"),
        "python": platform.python_version(), "packages": packages,
        "tools_on_path": {name: bool(shutil.which(name)) for name in TOOLS},
        "clock_files": clocks,
        "cuda_simulator_requested": os.environ.get("NUMBA_ENABLE_CUDASIM", "") not in ("", "0"),
    }


def is_orin_nano(meta):
    model = (meta.get("model") or "").lower()
    return (meta.get("architecture") == "aarch64" and "orin" in model
            and "nano" in model and bool(meta.get("l4t"))
            and not meta.get("cuda_simulator_requested"))


def eligible_device(payload):
    devices = payload.get("devices", [])
    return (len(devices) == 1 and devices[0].get("cc_major") == 8
            and devices[0].get("cc_minor") == 7 and devices[0].get("sm_count", 0) > 0)


class Recorder:
    def __init__(self, out):
        self.out = out.resolve()
        self.out.mkdir(mode=0o700, parents=False, exist_ok=False)
        self.records = []

    def put(self, name, data):
        (self.out / name).write_text(json.dumps(data, indent=2, sort_keys=True) + "\n")

    def skip(self, name, reason):
        self.records.append({"name": name, "status": "skipped", "reason": reason})
        self.put("commands.json", self.records)
        return False

    def run(self, name, argv, seconds=30):
        executable = str(argv[0])
        found = (self.out / executable).is_file() if executable.startswith("./") else shutil.which(executable)
        if not found:
            return self.skip(name, "executable not on PATH")
        argv = list(map(str, argv))
        record = {"name": name, "argv": [redact(x.replace(str(self.out), "<output>")) for x in argv],
                  "started_utc": utc(), "timeout_s": seconds, "exit_code": None}
        started = time.monotonic()
        try:
            # No shell, no sudo, no package installer, no network command.
            proc = subprocess.Popen(argv, cwd=self.out, stdout=subprocess.PIPE,
                                    stderr=subprocess.PIPE, start_new_session=True)
            try:
                stdout, stderr = proc.communicate(timeout=seconds)
                record["status"] = "exited"
            except subprocess.TimeoutExpired:
                try:
                    os.killpg(proc.pid, signal.SIGKILL)
                except ProcessLookupError:
                    pass
                stdout, stderr = proc.communicate()
                record["status"] = "timeout"
            record["exit_code"] = proc.returncode
        except OSError as exc:
            stdout, stderr = b"", str(exc).encode()
            record["status"] = "spawn_error"
        for channel, raw in (("stdout", stdout), ("stderr", stderr)):
            record[channel + "_bytes_before_redaction"] = len(raw)
            record[channel + "_truncated"] = len(raw) > LOG_LIMIT
            text = redact(raw[:LOG_LIMIT].decode("utf-8", "replace").replace(str(self.out), "<output>"))
            (self.out / (name + "." + channel + ".txt")).write_text(text)
        record["elapsed_host_s"] = round(time.monotonic() - started, 6)
        record["finished_utc"] = utc()
        self.records.append(record)
        self.put("commands.json", self.records)
        return record["status"] == "exited" and record["exit_code"] == 0

    def manifest(self):
        hashes = {}
        for path in sorted(self.out.rglob("*")):
            if path.is_file() and not path.is_symlink() and path != self.out / "sha256.json":
                digest = hashlib.sha256()
                with path.open("rb") as stream:
                    for chunk in iter(lambda: stream.read(1024 * 1024), b""):
                        digest.update(chunk)
                hashes[str(path.relative_to(self.out))] = {"bytes": path.stat().st_size,
                                                          "sha256": digest.hexdigest()}
        self.put("sha256.json", hashes)


def preflight(rec, meta):
    rec.put("inventory.json", meta)
    rec.run("packages", ["dpkg-query", "-W", "-f=${Package}\t${Version}\t${Status}\n",
                         "nvidia-jetpack*", "nvidia-l4t-core", "nvidia-l4t-cuda*",
                         "cuda-*", "nsight-*", "nvidia-l4t-cudadebuggingsupport"])
    for tool in TOOLS:
        if tool not in ("tegrastats", "nvpmodel", "jetson_clocks"):
            args = ["--nx", "--version"] if tool == "cuda-gdb" else ["--version"]
            rec.run(tool + "-version", [tool, *args], 15)
    if is_orin_nano(meta):
        rec.run("power-mode", ["nvpmodel", "-q"])
        rec.run("clock-status", ["jetson_clocks", "--show"])
    else:
        rec.skip("power-mode", "not detected as Jetson Orin Nano")
        rec.skip("clock-status", "not detected as Jetson Orin Nano")
    # Inspect only candidate CUPTI filenames, not user directory listings.
    paths = []
    for root in (Path("/usr/local/cuda/extras/CUPTI/lib64"),
                 Path("/usr/local/cuda/targets/aarch64-linux/lib"),
                 Path("/usr/lib/aarch64-linux-gnu")):
        paths += [str(p) for p in root.glob("libcupti.so*")]
    rec.put("cupti-candidates.json", sorted(set(paths)))


def native_gate(rec, meta):
    if not is_orin_nano(meta):
        return rec.skip("native-gate", "requires aarch64 Orin Nano model, L4T and simulator disabled")
    if not rec.run("driver-device", [sys.executable, HERE / "device_probe.py"]):
        return rec.skip("native-gate", "CUDA driver discovery failed")
    try:
        info = json.loads((rec.out / "driver-device.stdout.txt").read_text())
    except (ValueError, OSError):
        return rec.skip("native-gate", "could not parse driver discovery")
    if not eligible_device(info):
        return rec.skip("native-gate", "expected one CC 8.7 device with positive SM count")
    return True


def build(rec, debug=False):
    return rec.run("build-reference", ["nvcc", "-arch=sm_87",
                   *(["-g", "-G"] if debug else ["-lineinfo"]),
                   HERE / "reference.cu", "-o", "reference"], 90)


def target_command(rec, meta, target):
    if target == "cpp":
        return ["./reference"] if build(rec) else None
    if meta["packages"]["numba-cuda-mlir"] != "0.6.0":
        rec.skip("python-backend", "course pin numba-cuda-mlir 0.6.0 not installed; no installation attempted")
        return None
    return [sys.executable, str(HERE / "vector_add.py")]


def inspect_sqlite(rec):
    path = rec.out / "trace.sqlite"
    if not path.is_file():
        return rec.skip("sqlite-inspection", "expected SQLite export missing")
    try:
        with sqlite3.connect(path.as_uri() + "?mode=ro", uri=True) as db:
            schema = db.execute("SELECT name,sql FROM sqlite_master WHERE type='table' ORDER BY name").fetchall()
            present = {name for name, _ in schema}
            counts = {}
            for name in ("CUPTI_ACTIVITY_KIND_KERNEL", "CUPTI_ACTIVITY_KIND_RUNTIME",
                         "CUPTI_ACTIVITY_KIND_MEMCPY", "NVTX_EVENTS", "StringIds", "EXPORT_META_DATA"):
                if name in present:
                    counts[name] = db.execute('SELECT count(*) FROM "' + name + '"').fetchone()[0]
            version = db.execute("SELECT * FROM EXPORT_META_DATA").fetchall() if "EXPORT_META_DATA" in present else []
        rec.put("sqlite-inventory.json", {"tables": schema, "row_counts": counts, "export_metadata": version})
        return True
    except (sqlite3.Error, OSError, TypeError) as exc:
        return rec.skip("sqlite-inspection", redact(str(exc)))


def experiment(rec, meta, stage, target):
    if not native_gate(rec, meta):
        return False
    if stage == "device":
        return True
    if stage == "telemetry":
        rec.run("telemetry", ["tegrastats", "--interval", "500"], 3)
        # Intentional timeout terminates only this process group; no global --stop.
        return rec.records[-1]["status"] == "timeout"
    if stage == "cupti":
        return rec.run("cupti-version", [sys.executable, "-c",
            "import ctypes as c; lib=c.CDLL('libcupti.so'); v=c.c_uint(); "
            "rc=lib.cuptiGetVersion(c.byref(v)); print('CUPTI status/version:',rc,v.value); raise SystemExit(int(rc!=0))"])
    if stage == "inspect":
        return (rec.run("ptx", ["nvcc", "-arch=sm_87", "-ptx", HERE / "reference.cu", "-o", "reference.ptx"], 90)
                and rec.run("assemble", ["ptxas", "-arch=sm_87", "-v", "reference.ptx", "-o", "reference.cubin"])
                and rec.run("resources", ["cuobjdump", "--dump-resource-usage", "reference.cubin"])
                and rec.run("disassembly", ["nvdisasm", "reference.cubin"]))
    if stage == "gdb":
        if not build(rec, debug=True):
            return False
        return rec.run("debugger", ["cuda-gdb", "--nx", "--batch",
                       "-ex", "set breakpoint pending on",
                       "-ex", "break reference.cu:10", "-ex", "run",
                       "-ex", "info cuda threads", "-ex", "cuda block (0,0,0) thread (0,0,0)",
                       "-ex", "info locals", "-ex", "print i", "-ex", "print sum",
                       "-ex", "disable breakpoints", "-ex", "continue",
                       "--args", "./reference"], 90)
    if stage == "sanitizer-negative":
        if target != "cpp":
            return rec.skip("negative", "requires explicit --target cpp; never run faulty fixture without memcheck")
        if not build(rec, debug=True):
            return False
        rec.run("memcheck-negative", ["compute-sanitizer", "--tool", "memcheck",
                "--error-exitcode", "86", "./reference", "--faulty"], 90)
        # A nonzero exit alone is NOT proof; inspect the raw diagnostic.
        return False
    if stage == "python-debug":
        if meta["packages"]["numba-cuda-mlir"] != "0.6.0":
            return rec.skip("python-debug", "course package pin not installed")
        source = (HERE / "vector_add.py").read_text().replace("@cuda.jit\n", "@cuda.jit(debug=True)\n", 1)
        source += "\n    print('dispatcher inspect_asm available:', callable(getattr(kernel, 'inspect_asm', None)))\n"
        source += "    if callable(getattr(kernel, 'inspect_asm', None)):\n        print(kernel.inspect_asm())\n"
        (rec.out / "python_debug.py").write_text(source)
        return rec.run("python-debug", [sys.executable, "python_debug.py"], 90)
    cmd = target_command(rec, meta, target)
    if cmd is None:
        return False
    if stage == "native":
        return rec.run("correctness", cmd, 90)
    if stage == "sanitizer":
        return rec.run("memcheck-positive", ["compute-sanitizer", "--tool", "memcheck",
                       "--error-exitcode", "86", *cmd], 90)
    if stage == "ncu":
        return (rec.run("metric-query", ["ncu", "--query-metrics"], 60)
                and rec.run("section-list", ["ncu", "--list-sections"])
                and rec.run("profile", ["ncu", "--section", "LaunchStats", "--launch-count", "1",
                                       "--export", "launch", *cmd], 120)
                and rec.run("profile-csv", ["ncu", "--import", "launch.ncu-rep", "--page", "raw", "--csv"]))
    if stage == "nsys":
        if target == "python":
            # Optional annotation, not a requirement to install another package.
            wrapper = "import sys, contextlib\nsys.path.insert(0, sys.argv[1])\n"
            wrapper += "from vector_add import main\n"
            wrapper += "try:\n    import nvtx\n    scope = nvtx.annotate('three-element vector add')\n    print('NVTX annotation requested')\nexcept ImportError:\n    scope = contextlib.nullcontext()\n    print('NVTX package unavailable; CUDA-only evidence')\n"
            wrapper += "with scope:\n    result = main()\nif result.tolist() != [11., 22., 33.]:\n    raise SystemExit('CPU oracle mismatch')\n"
            (rec.out / "trace_target.py").write_text(wrapper)
            cmd = [sys.executable, "trace_target.py", str(HERE)]
        return (rec.run("profile", ["nsys", "profile", "--trace=cuda,nvtx", "--sample=none",
                                   "--cpuctxsw=none", "--output=trace", *cmd], 120)
                and rec.run("export", ["nsys", "export", "--type=sqlite", "--output=trace.sqlite",
                                       "trace.nsys-rep"], 60)
                and inspect_sqlite(rec))
    return rec.skip(stage, "unimplemented stage")


def parse_args(argv=None):
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--out", required=True, type=Path, help="new private evidence directory")
    parser.add_argument("--stage", choices=STAGES, default="preflight")
    parser.add_argument("--target", choices=("python", "cpp"),
                        help="Python default for workload stages; explicit cpp required for gdb, inspect and sanitizer-negative")
    parser.add_argument("--allow-native", action="store_true", help="explicitly permit one bounded native stage")
    args = parser.parse_args(argv)
    if args.stage != "preflight" and not args.allow_native:
        parser.error("native stages require --allow-native")
    # Resolve the actual workload/control before any filesystem or tool queries.
    # None is deliberately preserved for stages with no Python/C++ workload.
    if args.stage in ("preflight", "device", "telemetry", "cupti"):
        if args.target is not None:
            parser.error(f"{args.stage} does not accept --target")
    elif args.stage in ("gdb", "inspect", "sanitizer-negative"):
        if args.target != "cpp":
            parser.error(f"{args.stage} requires explicit --target cpp")
    elif args.stage == "python-debug":
        if args.target == "cpp":
            parser.error("python-debug requires target python")
        args.target = "python"
    else:
        args.target = args.target or "python"
    return args


def main(argv=None):
    args = parse_args(argv)
    rec = Recorder(args.out)
    meta = metadata()
    rec.put("provenance.json", {
        "schema": 1, "source_base": BASE, "started_utc": utc(),
        "stage": args.stage, "target": args.target, "native_opt_in": args.allow_native,
        "kit_sha256": {f: hashlib.sha256((HERE / f).read_bytes()).hexdigest() for f in FILES},
        "classification": "local preflight" if args.stage == "preflight" else "native attempt; inspect evidence",
    })
    ok = False
    try:
        preflight(rec, meta)
        ok = True if args.stage == "preflight" else experiment(rec, meta, args.stage, args.target)
    finally:
        rec.put("summary.json", {"finished_utc": utc(), "commands_completed": len(rec.records),
                               "stage_completed": ok, "native_claim": "none automatically; review evidence"})
        rec.manifest()
    return 0 if ok else 1


if __name__ == "__main__":
    sys.exit(main())
