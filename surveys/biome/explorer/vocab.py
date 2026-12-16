from collections import Counter
from collections.abc import Iterable, Mapping
from functools import cache
from pathlib import Path

from etl.load import read, read_rows, read_yaml
from etl.transform import grid_items
from surveys.biome.explorer.frames import column, concepts, ideas, mentions
from surveys.biome.explorer.places import (
    MERGED_PLACES,
    PLACE_REALMS,
    place_of_biome,
    surfaces,
)
from surveys.biome.explorer.shapes import Entry, Labels, Override
from surveys.biome.schema import BIOME_MAP, RAW_RESPONSES

LABELS = Path(__file__).with_name("labels.yaml")


@cache
def labels() -> Labels:
    return read_yaml(LABELS, Labels)


def humanize(value: str) -> str:
    return value.replace("_", " ").capitalize()


def entries(
    values: Iterable[str],
    changes: Mapping[str, Override],
    details: Mapping[str, Entry] | None = None,
) -> list[Entry]:
    found = details or {}
    return [
        {
            **found.get(value, Entry(value=value, label=humanize(value))),
            **changes.get(value, Override()),
        }
        for value in values
    ]


def biome_details(biomes: Iterable[str]) -> dict[str, Entry]:
    spots = {
        row["biome"]: (float(row["dim1"]), float(row["dim2"]))
        for row in read_rows(BIOME_MAP)
    }
    details: dict[str, Entry] = {}
    for biome in biomes:
        place = place_of_biome()[biome]
        entry = Entry(
            value=biome,
            label=humanize(biome),
            place=place,
            realm=PLACE_REALMS.get(place, "overworld"),
        )
        if biome in spots:
            entry["x"], entry["y"] = spots[biome]
        details[biome] = entry
    return details


def form_biomes() -> list[str]:
    return list(grid_items(read(RAW_RESPONSES).columns).values())


def concept_entries() -> dict[str, Entry]:
    found = concepts()
    counts = Counter(zip(column(found, "concept"), column(found, "realm"), strict=True))
    ranked = sorted(counts.items(), key=lambda item: (-item[1], *item[0]))
    return {
        concept: Entry(value=concept, label=humanize(concept), realm=realm)
        for (concept, realm), _ in ranked
    }


def vocab() -> dict[str, list[Entry]]:
    named = labels()
    listed = form_biomes()
    places = surfaces()
    details = biome_details([*listed, *places])
    realms = concept_entries()
    return {
        "biome": entries(listed, named["biome"], details),
        "place": [
            *entries(places, named["biome"], details),
            *entries(MERGED_PLACES.values(), named["place"]),
        ],
        "aspect": entries(sorted(set(column(ideas(), "aspect"))), named["aspect"]),
        "request": entries(named["request"], named["request"]),
        "realm": entries(named["realm"], named["realm"]),
        "concept": entries(realms, named["concept"], realms),
    }


def mention_vocab() -> dict[str, list[Entry]]:
    return {
        kind: entries(mentions()[kind]["value"].value_counts().index, changes)
        for kind, changes in labels()["mentions"].items()
    }
