// Independent native C++ control; not a substitute for Python backend evidence.
#include <cuda_runtime.h>
#include <cstdio>
#include <cstring>
#include <cstdlib>
__global__ void vector_add(const float* a, const float* b, float* out, int n, bool faulty) {
    int i = blockIdx.x * blockDim.x + threadIdx.x;
    if (i < n) {
        float sum = a[i] + b[i];
        out[i] = sum;
    } else if (faulty && i == n) {
        out[i] = 123.0f; // one deliberately invalid store; memcheck only
    }
}
static void check(cudaError_t status) {
    if (status != cudaSuccess) {
        std::fprintf(stderr, "CUDA error: %s\n", cudaGetErrorString(status));
        std::exit(2);
    }
}
int main(int argc, char** argv) {
    bool faulty = argc == 2 && std::strcmp(argv[1], "--faulty") == 0;
    if (argc != 1 && !faulty) return 3;
    float a[] = {1, 2, 3}, b[] = {10, 20, 30}, out[] = {0, 0, 0};
    float *da, *db, *dout;
    check(cudaMalloc(&da, sizeof a)); check(cudaMalloc(&db, sizeof b));
    check(cudaMalloc(&dout, sizeof out));
    check(cudaMemcpy(da, a, sizeof a, cudaMemcpyHostToDevice));
    check(cudaMemcpy(db, b, sizeof b, cudaMemcpyHostToDevice));
    check(cudaMemcpy(dout, out, sizeof out, cudaMemcpyHostToDevice));
    vector_add<<<2,2>>>(da, db, dout, 3, faulty);
    check(cudaGetLastError()); check(cudaDeviceSynchronize());
    check(cudaMemcpy(out, dout, sizeof out, cudaMemcpyDeviceToHost));
    check(cudaFree(da)); check(cudaFree(db)); check(cudaFree(dout));
    std::printf("out = [%.1f, %.1f, %.1f]\n", out[0], out[1], out[2]);
    return out[0] == 11 && out[1] == 22 && out[2] == 33 ? 0 : 4;
}
