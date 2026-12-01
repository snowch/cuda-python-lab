"""Explicit opt-in driver discovery; no context creation or workload."""
import ctypes as C
import json

def main():
    lib = C.CDLL("libcuda.so.1")
    def call(name, types, *args):
        fn = getattr(lib, name)
        fn.argtypes = types
        fn.restype = C.c_int
        rc = fn(*args)
        if rc:
            raise RuntimeError(f"{name} returned CUDA driver error {rc}")
    I = C.c_int
    P = C.POINTER(I)
    call("cuInit", [C.c_uint], 0)
    version, count = I(), I()
    call("cuDriverGetVersion", [P], C.byref(version))
    call("cuDeviceGetCount", [P], C.byref(count))
    devices = []
    for ordinal in range(count.value):
        dev = I()
        call("cuDeviceGet", [P, I], C.byref(dev), ordinal)
        name = C.create_string_buffer(256)
        call("cuDeviceGetName", [C.POINTER(C.c_char), I, I], name, len(name), dev)
        attrs = {}
        # CUDA driver API CUdevice_attribute values.
        for key, attribute in (("sm_count", 16), ("cc_major", 75), ("cc_minor", 76)):
            value = I()
            call("cuDeviceGetAttribute", [P, I, I], C.byref(value), attribute, dev)
            attrs[key] = value.value
        devices.append({"ordinal": ordinal, "name": name.value.decode(errors="replace"), **attrs})
    print(json.dumps({"driver_api_version": version.value, "devices": devices}, sort_keys=True))
if __name__ == "__main__":
    main()
