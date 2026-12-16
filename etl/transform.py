import re
from collections.abc import Iterable, Mapping

import pandas as pd

GRID_ITEM = re.compile(r"\[([^\]]+)\]$", re.DOTALL)


def parse_form_timestamps(df: pd.DataFrame, column: str = "Timestamp") -> pd.DataFrame:
    df = df.copy()

    timestamps = (
        df[column]
        .astype("string")
        .str.strip()
        .str.replace(
            r"\s+GMT([+-])(\d{1,2})$",
            lambda match: f" {match.group(1)}{int(match.group(2)):02d}00",
            regex=True,
        )
    )

    df[column] = pd.to_datetime(
        timestamps,
        format="%Y/%m/%d %I:%M:%S %p %z",
    )

    return df


def slugify(value: str) -> str:
    value = value.lower().strip()
    value = re.sub(r"[^a-z0-9]+", "_", value)
    return value.strip("_")


def grid_items(columns: Iterable[str]) -> dict[str, str]:
    return {
        column: slugify(found.group(1))
        for column in columns
        if (found := GRID_ITEM.search(column))
    }


def ranking_grid(df: pd.DataFrame, ranks: Mapping[str, str]) -> pd.DataFrame:
    items = grid_items(df.columns)
    grid = df[list(items)].rename(columns=items)
    picked = {
        output: grid.eq(label).idxmax(axis=1).where(grid.eq(label).any(axis=1), "")
        for label, output in ranks.items()
    }
    return df.drop(columns=list(items)).assign(**picked)


def explode_labels(frame: pd.DataFrame, column: str) -> pd.DataFrame:
    return frame.assign(**{column: frame[column].str.split(";")}).explode(
        column, ignore_index=True
    )
