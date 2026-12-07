"""Execute the editable host program in Pyodide and forward CUDA calls to GPGPU-Sim."""

import ast
import builtins
from contextlib import redirect_stderr, redirect_stdout
from io import StringIO
import json
from types import ModuleType, SimpleNamespace
import traceback

import numpy as np
from pyodide.ffi import to_js


DTYPES = {name: np.dtype(name) for name in ("bool", "int32", "int64", "float32", "float64")}
CONSOLE_LIMIT = 16384


class Console(StringIO):
    truncated = False

    def write(self, text):
        remaining = max(0, CONSOLE_LIMIT - self.tell())
        self.truncated |= len(text) > remaining
        super().write(text[:remaining])
        return len(text)

    def result(self):
        return self.getvalue() + ("\n[Output truncated.]\n" if self.truncated else "")


def dimensions(value):
    result = (value,) if isinstance(value, int) else tuple(value)
    if not 1 <= len(result) <= 3 or any(type(n) is not int or not 0 < n <= 4096 for n in result):
        raise ValueError("Use up to three positive launch dimensions.")
    return result + (1,) * (3 - len(result))


def kernel_source(tree, name):
    function = next((node for node in tree.body if isinstance(node, ast.FunctionDef) and node.name == name), None)
    if function is None:
        raise TypeError("Define the GPU kernel at the top level of the program.")
    function.decorator_list = []
    used = {node.id for node in ast.walk(function) if isinstance(node, ast.Name) and isinstance(node.ctx, ast.Load)}
    constants = []
    for node in reversed(tree.body):
        if not isinstance(node, ast.Assign) or len(node.targets) != 1:
            continue
        target = node.targets[0]
        if isinstance(target, ast.Name) and target.id.isupper() and target.id in used:
            constants.append(node)
            used.update(value.id for value in ast.walk(node.value) if isinstance(value, ast.Name))
    return ast.unparse(ast.Module(body=[*reversed(constants), function], type_ignores=[]))


class DeviceArray:
    def __init__(self, bridge, data, purpose="toDevice", rank=0, current_device=None, peer_transport=None):
        if data.dtype.name not in DTYPES or not data.dtype.isnative or not 1 <= data.ndim <= 3:
            raise TypeError("Use a one- to three-dimensional device array of a supported numeric dtype.")
        self.bridge = bridge
        self.rank = rank
        self.current_device = current_device
        self.peer_transport = peer_transport
        self.handle = bridge.allocate(to_js(data.tobytes()), purpose)
        self.dtype, self.shape, self.size, self.strides = data.dtype, data.shape, data.size, data.strides
        self.ndim = data.ndim
        self.nbytes = data.nbytes

    def copy_to_host(self, target=None):
        data = bytes(self.bridge.read(self.handle).to_py())
        array = np.frombuffer(data, dtype=self.dtype).reshape(self.shape).copy()
        if target is None:
            return array
        np.copyto(target, array)
        return target

    def copy_to_device(self, data):
        if isinstance(data, DeviceArray):
            if data.size == 0:
                return
            if data.dtype != self.dtype or data.shape != self.shape:
                raise ValueError("The source and destination device arrays must have matching shape and dtype.")
            if self.current_device()[0] != self.rank:
                raise ValueError("Select the destination device before copying.")
            if self.peer_transport is not None:
                self.peer_transport.copy(self.rank, self.handle, data.rank, data.handle, self.nbytes)
            elif self.rank == data.rank:
                self.bridge.upload(self.handle, data.bridge.read(data.handle))
            else:
                raise ValueError("Peer access is unavailable.")
            return
        data = np.asarray(data, dtype=self.dtype)
        if data.shape != self.shape:
            raise ValueError("The host and device array shapes must match.")
        self.bridge.upload(self.handle, to_js(data.tobytes()))

    def describe(self):
        return ({"dtype": self.dtype.name, "ndim": self.ndim},
                {"buffer": self.handle, "elements": self.size, "itemsize": self.dtype.itemsize,
                 "shape": self.shape, "strides": self.strides})


def describe_argument(arg):
    if isinstance(arg, DeviceArray):
        return arg.describe()
    defaults = {int: "int64", float: "float64", bool: "bool"}
    value = np.asarray(arg, dtype=defaults.get(type(arg)))
    if value.ndim or value.dtype.name not in DTYPES:
        raise TypeError("Pass a numeric scalar or a device array to the kernel.")
    return ({"dtype": value.dtype.name, "ndim": 0},
            {"value": str(int.from_bytes(value.tobytes(), "little")), "bytes": value.dtype.itemsize})


class Kernel:
    def __init__(self, current_device, name, source):
        self.current_device, self.name, self.source = current_device, name, source

    def __getitem__(self, shape):
        if not isinstance(shape, tuple) or len(shape) != 2:
            raise ValueError("Launch the kernel with kernel[blocks, threads_per_block](...).")
        grid, block = map(dimensions, shape)

        def launch(*args):
            rank, bridge = self.current_device()
            if any(isinstance(arg, DeviceArray) and arg.rank != rank for arg in args):
                raise ValueError("Kernel arguments must belong to the selected device. Copy data into an array on that device before launching.")
            signature, values = zip(*map(describe_argument, args)) if args else ((), ())
            bridge.launch(json.dumps({"source": self.source, "kernel": self.name, "signature": signature,
                                           "args": values, "grid": grid, "block": block}))

        return launch


def run_program(source, filename, bridge, second_bridge=None, peer_transport=None):
    console = Console()
    try:
        tree = ast.parse(source, filename=filename)

        devices = [bridge] if second_bridge is None else [bridge, second_bridge]
        active_rank = 0

        def select_device(rank):
            nonlocal active_rank
            if type(rank) is not int or not 0 <= rank < len(devices):
                raise ValueError(f"Select a device in the range 0–{len(devices)-1}.")
            active_rank = rank

        def current_device():
            return active_rank, devices[active_rank]

        def device_array(data, purpose="toDevice"):
            rank, bridge = current_device()
            return DeviceArray(bridge, data, purpose, rank, current_device, peer_transport)

        def current_context():
            rank, _ = current_device()

            def can_access_peer(peer_device):
                return bool(peer_transport is not None and peer_transport.canAccess(rank, peer_device))

            def enable_peer_access(peer_context, flags=0):
                if flags != 0:
                    raise ValueError("Peer access flags must be zero.")
                if active_rank != rank or peer_transport is None:
                    raise ValueError("Select the destination context before enabling peer access.")
                peer_transport.enable(rank, peer_context)

            # The browser uses rank as an opaque context handle. Native code
            # uses the actual CUcontext handle returned by its context.
            return SimpleNamespace(handle=rank, can_access_peer=can_access_peer,
                                   enable_peer_access=enable_peer_access)

        def jit(function=None):
            if function is None:
                return jit
            return Kernel(current_device, function.__name__, kernel_source(ast.parse(source), function.__name__))

        # API bridge for the browser simulator, not the native MLIR compiler.
        # Keep the old namespace working for existing saved learner programs.
        numba = ModuleType("numba_cuda_mlir")
        numba.cuda = SimpleNamespace(
            jit=jit,
            select_device=select_device,
            current_context=current_context,
            to_device=lambda array: device_array(np.ascontiguousarray(array)),
            device_array=lambda shape, dtype=np.float64: device_array(np.empty(shape, dtype=dtype), "allocate"),
            synchronize=lambda: None,
        )
        for name in DTYPES:
            setattr(numba, name, DTYPES[name].type)

        def host_import(name, globals=None, locals=None, fromlist=(), level=0):
            if not level and name in {"numba", "numba_cuda_mlir", "numba_cuda_mlir.types"}:
                return numba
            return builtins.__import__(name, globals, locals, fromlist, level)

        scope = {"__name__": "__main__", "__builtins__": {**vars(builtins), "__import__": host_import}}
        with redirect_stdout(console), redirect_stderr(console):
            exec(compile(tree, filename, "exec"), scope)
        return json.dumps({"stdout": console.result()})
    except Exception:
        return json.dumps({"stdout": console.result(), "error": traceback.format_exc(limit=8)[-4500:]})
