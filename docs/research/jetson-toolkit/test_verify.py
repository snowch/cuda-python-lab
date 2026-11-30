"""Offline fixture tests: no CUDA libraries, device, profiler or mock native evidence."""
import hashlib
import json
from pathlib import Path
import sqlite3
import sys
import tempfile
import unittest
from unittest.mock import patch, Mock

import verify as v


ORIN = {"architecture": "aarch64", "model": "NVIDIA Jetson Orin Nano Developer Kit",
        "l4t": "fixture only", "cuda_simulator_requested": False,
        "packages": {"numba-cuda-mlir": "0.6.0"}}


class KitTests(unittest.TestCase):
    def test_native_gate(self):
        self.assertTrue(v.is_orin_nano(ORIN))
        for override in ({"architecture": "x86_64"}, {"l4t": None},
                         {"model": "Arm SBSA"}, {"cuda_simulator_requested": True}):
            self.assertFalse(v.is_orin_nano({**ORIN, **override}))
        self.assertTrue(v.eligible_device({"devices": [{"cc_major": 8, "cc_minor": 7, "sm_count": 8}]}))
        self.assertFalse(v.eligible_device({"devices": []}))
        self.assertFalse(v.eligible_device({"devices": [{"cc_major": 8, "cc_minor": 6, "sm_count": 8}]}))

    def test_blocked_host_does_not_run_driver(self):
        rec = Mock()
        rec.skip.return_value = False
        self.assertFalse(v.native_gate(rec, {**ORIN, "architecture": "x86_64"}))
        rec.run.assert_not_called()

    def test_cli_opt_in_required(self):
        with tempfile.TemporaryDirectory() as tmp:
            out = str(Path(tmp) / "out")
            with patch.object(sys, "argv", ["verify.py", "--out", out, "--stage", "native"]):
                with self.assertRaises(SystemExit) as error:
                    v.main()
                self.assertEqual(error.exception.code, 2)
                self.assertFalse(Path(out).exists())

    def test_target_stage_cli_matrix(self):
        # Check every stage and target combination without executing any stage.
        no_workload = ("preflight", "device", "telemetry", "cupti")
        cpp_only = ("gdb", "inspect", "sanitizer-negative")
        dual = ("native", "ncu", "nsys", "sanitizer")
        allowed = {s: {None: None} for s in no_workload}
        allowed.update({s: {"cpp": "cpp"} for s in cpp_only})
        allowed.update({s: {None: "python", "python": "python", "cpp": "cpp"} for s in dual})
        allowed["python-debug"] = {None: "python", "python": "python"}
        self.assertEqual(set(allowed), set(v.STAGES))
        with tempfile.TemporaryDirectory() as tmp:
            out = Path(tmp) / "not-created"
            for stage, targets in allowed.items():
                for target in (None, "python", "cpp"):
                    with self.subTest(stage=stage, target=target):
                        argv = ["--out", str(out), "--stage", stage]
                        if stage != "preflight":
                            argv.append("--allow-native")
                        if target is not None:
                            argv += ["--target", target]
                        if target in targets:
                            args = v.parse_args(argv)
                            self.assertEqual(args.target, targets[target])
                        else:
                            with patch.object(v, "Recorder") as recorder, patch.object(v, "metadata") as metadata:
                                with self.assertRaises(SystemExit) as error:
                                    v.main(argv)
                                self.assertEqual(error.exception.code, 2)
                                recorder.assert_not_called()
                                metadata.assert_not_called()
                        self.assertFalse(out.exists())

    def test_provenance_records_effective_target(self):
        # Synthetic dispatch only: no hardware query or native command.
        cases = [
            ([], "preflight", None),
            (["--stage", "device", "--allow-native"], "device", None),
            (["--stage", "telemetry", "--allow-native"], "telemetry", None),
            (["--stage", "cupti", "--allow-native"], "cupti", None),
            (["--stage", "native", "--allow-native"], "native", "python"),
            (["--stage", "ncu", "--target", "cpp", "--allow-native"], "ncu", "cpp"),
            (["--stage", "gdb", "--target", "cpp", "--allow-native"], "gdb", "cpp"),
            (["--stage", "inspect", "--target", "cpp", "--allow-native"], "inspect", "cpp"),
            (["--stage", "python-debug", "--allow-native"], "python-debug", "python"),
        ]
        with tempfile.TemporaryDirectory() as tmp:
            for i, (argv, stage, target) in enumerate(cases):
                with self.subTest(stage=stage):
                    out = Path(tmp) / str(i)
                    with patch.object(v, "metadata", return_value=ORIN), \
                         patch.object(v, "preflight"), \
                         patch.object(v, "experiment", return_value=False) as experiment:
                        rc = v.main(["--out", str(out), *argv])
                        if stage == "preflight":
                            self.assertEqual(rc, 0)
                            experiment.assert_not_called()
                        else:
                            self.assertEqual(rc, 1)
                            self.assertEqual(experiment.call_args.args[2:], (stage, target))
                    provenance = json.loads((out / "provenance.json").read_text())
                    self.assertEqual(provenance["stage"], stage)
                    self.assertEqual(provenance["target"], target)
                    self.assertEqual(provenance["native_opt_in"], stage != "preflight")

    def test_actual_local_recording(self):
        with tempfile.TemporaryDirectory() as tmp:
            rec = v.Recorder(Path(tmp) / "out")
            self.assertTrue(rec.run("ok", [sys.executable, "-c", "print('hello')"]))
            self.assertFalse(rec.run("fail", [sys.executable, "-c", "raise SystemExit(7)"]))
            self.assertFalse(rec.run("timeout", [sys.executable, "-c", "import time; time.sleep(2)"], .05))
            self.assertFalse(rec.run("missing", ["no-such-107-executable"]))
            # Relative executable must resolve inside the evidence directory.
            local = rec.out / "fixture"
            local.write_text("#!/bin/sh\nprintf 'local\\n'\n")
            local.chmod(0o700)
            self.assertTrue(rec.run("relative", ["./fixture"]))
            self.assertEqual([r["status"] for r in rec.records],
                             ["exited", "exited", "timeout", "skipped", "exited"])
            self.assertEqual(rec.records[1]["exit_code"], 7)
            self.assertEqual((rec.out / "ok.stdout.txt").read_text(), "hello\n")
            self.assertEqual((rec.out / "relative.stdout.txt").read_text(), "local\n")
            self.assertNotIn(str(Path.home()), v.redact(str(Path.home()) + "/private"))
            rec.manifest()
            manifest = json.loads((rec.out / "sha256.json").read_text())
            for name, info in manifest.items():
                data = (rec.out / name).read_bytes()
                self.assertEqual(info["bytes"], len(data))
                self.assertEqual(info["sha256"], hashlib.sha256(data).hexdigest())

    def test_preflight_no_driver_or_workload(self):
        with tempfile.TemporaryDirectory() as tmp:
            rec = v.Recorder(Path(tmp) / "out")
            with patch.object(v.shutil, "which", return_value=None):
                v.preflight(rec, {**ORIN, "architecture": "x86_64"})
            self.assertTrue((rec.out / "inventory.json").exists())
            self.assertTrue(all(r["status"] == "skipped" for r in rec.records))
            self.assertNotIn("driver-device", [r["name"] for r in rec.records])

    def test_negative_is_separate_and_wrapped(self):
        rec = Mock()
        rec.skip.return_value = False
        with patch.object(v, "native_gate", return_value=True), patch.object(v, "build", return_value=True):
            self.assertFalse(v.experiment(rec, ORIN, "sanitizer-negative", "python"))
            rec.run.assert_not_called()
            self.assertFalse(v.experiment(rec, ORIN, "sanitizer-negative", "cpp"))
            argv = rec.run.call_args.args[1]
            self.assertEqual(argv[0], "compute-sanitizer")
            self.assertEqual(argv[-2:], ["./reference", "--faulty"])

    def test_sqlite_lazy_tables(self):
        with tempfile.TemporaryDirectory() as tmp:
            rec = v.Recorder(Path(tmp) / "out")
            with sqlite3.connect(rec.out / "trace.sqlite") as db:
                db.execute("CREATE TABLE CUPTI_ACTIVITY_KIND_KERNEL(start INTEGER, end INTEGER)")
                db.execute("INSERT INTO CUPTI_ACTIVITY_KIND_KERNEL VALUES(100,200)")
            self.assertTrue(v.inspect_sqlite(rec))
            info = json.loads((rec.out / "sqlite-inventory.json").read_text())
            self.assertEqual(info["row_counts"], {"CUPTI_ACTIVITY_KIND_KERNEL": 1})
            self.assertEqual(info["export_metadata"], [])


if __name__ == "__main__":
    unittest.main()
