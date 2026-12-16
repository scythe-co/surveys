from collections.abc import Iterable
from functools import cache
from typing import TypeVar

import pandas as pd

from etl.load import convert, read
from etl.text.normalize import SUBSTANTIVE
from etl.transform import explode_labels
from surveys.biome.explorer.places import place_of_biome
from surveys.biome.pipeline.survey import CHOICES, change_ideas, intents, named_concepts
from surveys.biome.schema import ANSWERS, CHANGES, MENTIONS, NEW_BIOME, RESPONSES

WANTED = "grow"
VILLAGE = "village"

Value = TypeVar("Value")


def responses() -> pd.DataFrame:
    people = read(RESPONSES).set_index("response_id")
    answers = read(ANSWERS)

    def by_field(column: str) -> pd.DataFrame:
        return answers.pivot(
            index="response_id", columns="field", values=column
        ).reindex(people.index)

    status = by_field("status")
    usable = by_field("raw").where(status == SUBSTANTIVE)
    first, second, third = CHOICES
    return pd.DataFrame(
        {
            "day": people["timestamp"].str[:10],
            "first": people[first],
            "second": people[second],
            "third": people[third],
            "answered_changes": status[CHANGES] == SUBSTANTIVE,
            "answered_new": status[NEW_BIOME] == SUBSTANTIVE,
            "changes": usable[CHANGES].str.strip(),
            "new_biome": usable[NEW_BIOME].str.strip(),
        }
    ).reset_index()


def ideas() -> pd.DataFrame:
    rows = change_ideas()[["response_id", "idea", "biome", "aspect", "intent_group"]]
    for column in ("biome", "aspect"):
        rows = explode_labels(rows, column)
    return (
        pd.DataFrame(
            {
                "response_id": rows["response_id"],
                "idea": rows["idea"],
                "place": rows["biome"].map(place_of_biome()),
                "aspect": rows["aspect"].where(~rows["aspect"].isin(["", "*"])),
                "kind": rows["intent_group"],
            }
        )
        .drop_duplicates()
        .reset_index(drop=True)
    )


def concepts() -> pd.DataFrame:
    return named_concepts()[["response_id", "concept", "term", "realm"]]


def terms() -> pd.DataFrame:
    rows = change_ideas()
    matches = rows["matched"].str.split("; ").explode().str.partition("=")
    keep = ~matches[0].isin({"", *intents().intent})
    return pd.DataFrame(
        {
            "response_id": rows.loc[matches.index[keep], "response_id"],
            "term": matches.loc[keep, 2],
        }
    ).drop_duplicates()


@cache
def mentions() -> dict[str, pd.DataFrame]:
    return {str(kind): table for kind, table in read(MENTIONS).groupby("kind")}


def placed(ideas: pd.DataFrame, name: str) -> pd.DataFrame:
    rows = ideas[["response_id", "biome", name]]
    for column in ("biome", name):
        rows = explode_labels(rows, column)
    places = rows["biome"].map(place_of_biome())
    return (
        rows.assign(place=places)[(rows[name] != "*") & places.notna()]
        .drop(columns="biome")
        .drop_duplicates()
    )


def village_requests() -> pd.DataFrame:
    ideas = change_ideas()
    rows = placed(ideas[ideas["intent_group"] == WANTED], "structures")
    return rows[rows["structures"] == VILLAGE]


def column(frame: pd.DataFrame, name: str) -> list[str]:
    return convert(frame[name].dropna().tolist(), list[str], name)


def blanks(frame: pd.DataFrame, name: str) -> list[str | None]:
    values = frame[name].astype(object).where(frame[name].notna(), None).tolist()
    return [value or None for value in convert(values, list[str | None], name)]


def distinct(values: Iterable[str | None]) -> list[str]:
    return list(dict.fromkeys(value for value in values if value))


def by_person(ids: list[str], values: list[Value]) -> dict[str, list[Value]]:
    grouped: dict[str, list[Value]] = {}
    for person, value in zip(ids, values, strict=True):
        grouped.setdefault(person, []).append(value)
    return grouped


def grouped(table: pd.DataFrame, name: str) -> dict[str, list[str]]:
    return by_person(column(table, "response_id"), column(table, name))
