from collections.abc import Collection
from dataclasses import dataclass
from pathlib import Path
from typing import TypeVar

import msgspec
import pandas as pd

T = TypeVar("T")


@dataclass(frozen=True)
class Table:
    path: Path
    columns: tuple[str, ...]


def require(table: Table, header: Collection[str]) -> None:
    missing = [column for column in table.columns if column not in header]
    if missing:
        raise ValueError(f"{table.path}: missing column {', '.join(missing)}")


def read(table: Table) -> pd.DataFrame:
    frame = pd.read_csv(table.path, dtype=str, keep_default_na=False)
    require(table, frame.columns)
    return frame


def read_rows(table: Table) -> list[dict[str, str]]:
    return convert(
        read(table).to_dict("records"), list[dict[str, str]], str(table.path)
    )


def write(table: Table, frame: pd.DataFrame) -> None:
    require(table, frame.columns)
    table.path.parent.mkdir(parents=True, exist_ok=True)
    frame.to_csv(table.path, index=False)


def read_yaml(path: Path, kind: type[T]) -> T:
    return msgspec.yaml.decode(path.read_bytes(), type=kind)


def convert(value: object, kind: type[T], where: str) -> T:
    try:
        return msgspec.convert(value, kind)
    except msgspec.ValidationError as error:
        raise ValueError(f"{where}: {error}") from error
