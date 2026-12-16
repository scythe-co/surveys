import numpy as np
import numpy.typing as npt
import pandas as pd

NULL_RUNS = 200
NULL_TRADES = 10
NULL_SEED = 0
MAP_DIMENSIONS = 2


def indicators(sets: pd.Series) -> pd.DataFrame:
    items = sorted({item for values in sets for item in values})
    return pd.DataFrame(
        [[item in values for item in items] for values in sets],
        index=sets.index,
        columns=items,
    ).astype(int)


def distinctive(items: pd.DataFrame, members: pd.Series) -> pd.Series:
    rate, size = items.mean(), int(members.sum())
    spread = np.sqrt(size * rate * (1 - rate) * (1 - size / len(items)))
    return (items[members].sum() - size * rate) / spread


def trade(values: npt.NDArray[np.int_], rng: np.random.Generator) -> None:
    left, right = rng.permutation(len(values))[: len(values) // 2 * 2].reshape(2, -1)
    a, b = values[left], values[right]
    differ = a != b
    order = np.where(differ, rng.random(a.shape), 1).argsort(axis=1).argsort(axis=1)
    taken = order < (a > b).sum(axis=1, keepdims=True)
    values[left] = np.where(differ, taken, a)
    values[right] = np.where(differ, ~taken, b)


def pairs(matrix: pd.DataFrame, minimum: float) -> pd.DataFrame:
    rng = np.random.default_rng(NULL_SEED)
    values = matrix.to_numpy()
    observed = values.T @ values
    shuffled = values.copy()
    null: list[npt.NDArray[np.int_]] = []
    for _ in range(NULL_RUNS):
        for _ in range(NULL_TRADES):
            trade(shuffled, rng)
        null.append(shuffled.T @ shuffled)
    expected = np.mean(null, axis=0)
    spread = np.maximum(np.std(null, axis=0), 1e-9)
    names = matrix.columns
    return pd.DataFrame(
        [
            {
                "a": names[i],
                "b": names[j],
                "lift": observed[i, j] / expected[i, j],
                "z": (observed[i, j] - expected[i, j]) / spread[i, j],
            }
            for i in range(len(names))
            for j in range(i + 1, len(names))
            if expected[i, j] >= minimum
        ]
    )


def correspondence(matrix: pd.DataFrame) -> pd.DataFrame:
    table = matrix.to_numpy(dtype=float)
    table = table[table.sum(axis=1) > 0]
    share = table / table.sum()
    rows, columns = share.sum(axis=1), share.sum(axis=0)
    expected = np.outer(rows, columns)
    residuals = (share - expected) / np.sqrt(expected)
    _, values, vectors = np.linalg.svd(residuals, full_matrices=False)
    coordinates = (
        vectors[:MAP_DIMENSIONS].T * values[:MAP_DIMENSIONS] / np.sqrt(columns)[:, None]
    )
    return pd.DataFrame(
        coordinates,
        index=matrix.columns,
        columns=[f"dim{d + 1}" for d in range(MAP_DIMENSIONS)],
    )
