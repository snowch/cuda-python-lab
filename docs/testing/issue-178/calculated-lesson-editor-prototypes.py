"""Review evidence: small CPU-reference experiments, not production lesson starters.

No real CUDA timing, GPU allocation, energy measurement or multi-GPU execution.
Run with Python 3; each assertion verifies the proposed worked example/variation.
"""


# 44: count the causal query/key pairs, instead of providing the answer.
def attention_counts(prompt, heads=4, kv_heads=2, dim=2, element_bytes=2):
    prefill_pairs = heads * sum(range(1, prompt + 1))
    decode_pairs = heads * (prompt + 1)
    bytes_per_position = 2 * kv_heads * dim * element_bytes
    return prefill_pairs, decode_pairs, prompt * bytes_per_position, (prompt + 1) * bytes_per_position


assert attention_counts(4) == (40, 20, 64, 80)
assert attention_counts(8) == (144, 36, 128, 144)


# 46: actual arithmetic, hypothetical storage. The production version could
# use a scalar CUDA projection for the dot products after capability checks.
def projection(scale, budget=64, tolerance=0.0625):
    weights = [0.125, 0.375, 2, -1]
    inputs = [[1, 2, 1, 0], [0, 1, -1, 2]]
    dot = lambda values, w: sum(a * b for a, b in zip(values, w))
    reference = [dot(a, weights) for a in inputs]
    if scale is None:
        reconstructed = weights
        weight_bytes = 4 * len(weights)
    else:
        reconstructed = [
            max(-127, min(127, round(w / scale))) * scale
            for w in weights
        ]
        weight_bytes = len(weights) + 4
    outputs = [dot(a, reconstructed) for a in inputs]
    error = max(abs(a - b) for a, b in zip(outputs, reference))
    storage = weight_bytes + 4 * len(inputs) * len(weights) + 4 * len(inputs) + 16
    return outputs, storage, error, storage <= budget and error <= tolerance


assert projection(None) == ([2.875, -3.625], 72, 0, False)
assert projection(0.125) == ([2.875, -3.625], 64, 0, True)
assert projection(0.5) == ([3.0, -3.5], 64, 0.125, False)
assert not any(projection(scale, budget=63)[-1] for scale in (None, 0.125, 0.5))


# 48: integrate samples, not hardware readings. Unequal intervals make
# the distinction between sample averaging and time averaging observable.
def energy(samples, items):
    seconds = samples[-1][0] - samples[0][0]
    joules = sum(
        (t1 - t0) * (w0 + w1) / 2
        for (t0, w0), (t1, w1) in zip(samples, samples[1:])
    )
    return joules, items / seconds, joules / items if items else None


assert energy([(0, 4), (2, 8), (4, 4)], 12) == (24, 3, 2)
assert energy([(0, 4), (1, 8), (4, 8)], 12) == (30, 3, 2.5)


# 51: rank-local arithmetic and reassembly; no physical multi-GPU claim.
def multiply(x, w):
    return [[sum(a * b for a, b in zip(row, column)) for column in zip(*w)] for row in x]


def partition(rank_count):
    x = [[i + j + 1 for j in range(3)] for i in range(5)]
    w = [[j + k + 1 for k in range(2)] for j in range(3)]
    count, extra = divmod(len(x), rank_count)
    pieces, output = [], []
    for rank in range(rank_count):
        start = rank * count + min(rank, extra)
        end = start + count + (rank < extra)
        pieces.append(list(range(start, end)))
        output.extend(multiply(x[start:end], w))
    assert output == multiply(x, w)
    return pieces, output


assert partition(2)[0] == [[0, 1, 2], [3, 4]]
assert partition(4)[0] == [[0, 1], [2], [3], [4]]
assert partition(2)[1] == [[14, 20], [20, 29], [26, 38], [32, 47], [38, 56]]

def tensor_partition():
    x = [[i + j + 1 for j in range(3)] for i in range(5)]
    w = [[j + k + 1 for k in range(2)] for j in range(3)]
    # Two ranks own matching slices of the contracted dimension.
    partials = [multiply([row[:2] for row in x], w[:2]),
                multiply([row[2:] for row in x], w[2:])]
    output = [[a + b for a, b in zip(left, right)]
              for left, right in zip(*partials)]
    assert output == multiply(x, w)
    return partials, output


assert [partial[0] for partial in tensor_partition()[0]] == [[5, 8], [9, 12]]
assert tensor_partition()[1] == partition(2)[1]



# 53: execute the logical ring. Each phase reads a snapshot so in-place
# updates cannot leak values into other ranks within the same step.
def ring_all_reduce(inputs):
    p = len(inputs)
    width = len(inputs[0]) // p
    chunks = [[row[i * width:(i + 1) * width] for i in range(p)] for row in inputs]
    for phase in ("reduce-scatter", "all-gather"):
        for step in range(p - 1):
            before = [[chunk[:] for chunk in rank] for rank in chunks]
            for rank in range(p):
                sender = (rank - 1) % p
                index = (sender - step + (phase == "all-gather")) % p
                sent = before[sender][index]
                chunks[rank][index] = (
                    [a + b for a, b in zip(before[rank][index], sent)]
                    if phase == "reduce-scatter" else sent[:]
                )
    result = [sum(rank, []) for rank in chunks]
    expected = [sum(column) for column in zip(*inputs)]
    assert all(row == expected for row in result)
    return result[0], 2 * (p - 1) * width * 4


assert ring_all_reduce([[1, 2, 3, 4], [5, 6, 7, 8]]) == ([6, 8, 10, 12], 16)
assert ring_all_reduce([[1, 2, 3, 4], [15, 6, 7, 8]]) == ([16, 8, 10, 12], 16)
assert ring_all_reduce([list(range(i, i + 4)) for i in (1, 5, 9, 13)]) == ([28, 32, 36, 40], 24)


# 54: compare several designs, not a form with independently selected knobs.
def scaling(ranks, work=8, budget=64, last_rank_multiplier=1):
    quotient, extra = divmod(work, ranks)
    counts = [quotient + (i < extra) for i in range(ranks)]
    compute = [count * 2 * (last_rank_multiplier if i == ranks - 1 else 1)
               for i, count in enumerate(counts)]
    # Declared illustrative communication cost; not network measurements.
    communication = 0 if ranks == 1 else 2 + 8000 / (1000 * 4)
    live_bytes = max(16 + count * 4 for count in counts)
    return 2 + max(compute) + communication, live_bytes, live_bytes <= budget


assert scaling(1) == (18, 48, True)
assert scaling(2) == (14, 32, True)
assert scaling(4) == (10, 24, True)
assert scaling(4, budget=26, last_rank_multiplier=3) == (18, 24, True)

if __name__ == "__main__":
    print("44: prefill/decode pairs, KV before/after:", attention_counts(4), attention_counts(8))
    print("46: projection candidates:", [projection(s) for s in (None, 0.125, 0.5)])
    print("48: equal/unequal intervals:", energy([(0, 4), (2, 8), (4, 4)], 12),
          energy([(0, 4), (1, 8), (4, 8)], 12))
    print("51: two/four ranks:", partition(2), partition(4))
    print("53: two ranks:", ring_all_reduce([[1, 2, 3, 4], [5, 6, 7, 8]]))
    print("54: one/two/four hypothetical ranks:", [scaling(r) for r in (1, 2, 4)])
    print("All worked-example and edit assertions passed.")
