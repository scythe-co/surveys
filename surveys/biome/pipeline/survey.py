from functools import cache

import msgspec
import pandas as pd

from etl.load import read, read_yaml
from etl.text.normalize import SUBSTANTIVE
from surveys.biome.paths import LEXICON
from surveys.biome.schema import CONCEPTS, IDEAS

CHOICES = ["first_choice", "second_choice", "third_choice"]


class Biomes(msgspec.Struct, frozen=True):
    biome: dict[str, list[str]]
    members: dict[str, list[str]]


class Intents(msgspec.Struct):
    intent: dict[str, list[str]]
    intent_groups: dict[str, str]


@cache
def biomes() -> Biomes:
    return read_yaml(LEXICON / "biomes.yaml", Biomes)


@cache
def intents() -> Intents:
    return read_yaml(LEXICON / "intents.yaml", Intents)


def intent_groups() -> dict[str, str]:
    return intents().intent_groups


@cache
def change_ideas() -> pd.DataFrame:
    return read(IDEAS)


@cache
def named_concepts() -> pd.DataFrame:
    table = read(CONCEPTS)
    return table[table["concept"] != "*"]


def substantive(answers: pd.DataFrame) -> pd.DataFrame:
    return answers[answers["status"] == SUBSTANTIVE]


def favourites(responses: pd.DataFrame) -> pd.Series:
    chosen = responses.set_index("response_id")[CHOICES]
    rows: list[list[str]] = chosen.to_numpy().tolist()
    return pd.Series(
        [{biome for biome in row if biome} for row in rows], index=chosen.index
    )
