from numba_cuda_mlir import cuda


@cuda.jit
def kernel(x, y, out, n, alpha):
    i = cuda.grid(1)
    if i < n:
        out[i] = alpha * x[i] + y[i]


# Host code
def main():
    import numpy as np
    from numba_cuda_mlir import cuda

    x_host = np.array([
        0, 0.5, 1, 1.5, 2, 2.5, 3, 3.5,
        4, 4.5, 5, 5.5, 6, 6.5, 7, 7.5,
        8, 8.5, 9, 9.5, 10, 10.5, 11, 11.5,
        12, 12.5, 13, 13.5, 14, 14.5, 15, 15.5,
        16,
    ], dtype=np.float32)
    x = cuda.to_device(x_host)

    y_host = np.array([
        1, 0.5, 0, -0.5, -1, -1.5, -2, -2.5,
        -3, -3.5, -4, -4.5, -5, -5.5, -6, -6.5,
        -7, -7.5, -8, -8.5, -9, -9.5, -10, -10.5,
        -11, -11.5, -12, -12.5, -13, -13.5, -14, -14.5,
        -15,
    ], dtype=np.float32)
    y = cuda.to_device(y_host)

    out = cuda.device_array(33, dtype=np.float32)

    upload_bytes = x_host.nbytes + y_host.nbytes
    download_bytes = 0
    for launch_index in range(3):
        if launch_index > 0:
            x.copy_to_device(x_host)
            y.copy_to_device(y_host)
            upload_bytes += x_host.nbytes + y_host.nbytes
        kernel[2, 32](x, y, out, 33, np.float32(2.5))
        result = out.copy_to_host()
        download_bytes += result.nbytes
    print("out =", result.tolist())
    print("logical bytes =", upload_bytes, download_bytes)
    return result


if __name__ == "__main__":
    actual = main()
