import re
from collections.abc import Iterable
from dataclasses import dataclass

import msgspec
import pandas as pd

from etl.load import read, read_yaml, write
from etl.text.lexicon import (
    Labeler,
    Matcher,
    labels_of,
    load_lexicon,
    load_matcher,
)
from etl.text.normalize import answer_status, normalize
from etl.text.segment import segment
from surveys.biome.paths import LEXICON
from surveys.biome.pipeline.survey import intent_groups, substantive
from surveys.biome.schema import (
    ANSWERS,
    CHANGES,
    CONCEPTS,
    IDEAS,
    MENTIONS,
    NEW_BIOME,
    RESPONSES,
)

FIELDS = [CHANGES, NEW_BIOME]
INTENT_PRIORITY = ["remove", "less", "dislike", "keep", "add", "more", "change"]
DEFAULT_INTENT = "add"
NOVEL_INTENTS = {"more": "add"}
VAGUE_ASPECT = "general"
PLACEHOLDER_ASPECT = "size"
FALLBACK_ASPECT = "generation"
TASKS = ["biome", "aspect", "intent", "creature"]
MENTIONED = ["mobs", "trees", "promises"]
WOOD = "wood"
JOINERS = ["or", "and", "coloured", "colored", "tinted", "toned", "light", "dark"]
DEFAULT_REALM = "overworld"


def joined(labels: Iterable[str]) -> str:
    return ";".join(sorted(labels)) or "*"


class Entities(msgspec.Struct):
    vanilla: list[str]


class Concepts(msgspec.Struct):
    realm: dict[str, str]
    generic: dict[str, str]


def resolve_aspects(aspects: set[str]) -> set[str]:
    vague = {a for a in aspects if a.startswith(VAGUE_ASPECT)}
    concrete = aspects - vague - {PLACEHOLDER_ASPECT}
    return (
        concrete
        or vague
        or ({FALLBACK_ASPECT} if PLACEHOLDER_ASPECT in aspects else set())
    )


def resolve_intent(intents: set[str], *, novel: bool) -> str:
    for intent in INTENT_PRIORITY:
        if intent in intents:
            return NOVEL_INTENTS.get(intent, intent) if novel else intent
    return DEFAULT_INTENT


def drop_generic(labels: set[str], concepts: Concepts) -> set[str]:
    specific = {
        concepts.realm.get(label, DEFAULT_REALM)
        for label in labels - set(concepts.generic)
    }
    return {label for label in labels if concepts.generic.get(label) not in specific}


@dataclass(frozen=True)
class Matching:
    matchers: dict[str, Matcher]
    aspects: Labeler
    biomes: Labeler
    intents: Labeler
    creatures: Labeler
    vanilla: set[str]
    mentions: dict[str, Labeler]
    structures: Labeler


def answer_table(responses: pd.DataFrame) -> pd.DataFrame:
    answers = responses.melt(
        id_vars="response_id",
        value_vars=FIELDS,
        var_name="field",
        value_name="raw",
    )
    return answers.assign(
        norm=answers["raw"].map(normalize), status=answers["raw"].map(answer_status)
    )


def idea_rows(
    response_id: str, norm: str, matching: Matching
) -> list[dict[str, object]]:
    aspects, biomes, intents = matching.aspects, matching.biomes, matching.intents
    spans = segment(norm, lambda text: aspects(text) | biomes(text), intents)
    rows: list[dict[str, object]] = []
    target = "*"
    for number, (start, end) in enumerate(spans):
        text = norm[start:end]
        named = biomes(text)
        target = joined(named) if named else target
        intent = resolve_intent(
            intents(text), novel=bool(matching.creatures(text) - matching.vanilla)
        )
        rows.append(
            {
                "response_id": response_id,
                "idea": number,
                "biome": target,
                "aspect": joined(resolve_aspects(aspects(text))),
                "intent_group": intent_groups().get(intent),
                "mobs": joined(matching.mentions["mobs"](text)),
                "structures": joined(matching.structures(text)),
                "matched": "; ".join(
                    f"{label}={term}"
                    for match in matching.matchers.values()
                    for label, term in match(text)
                ),
            }
        )
    return rows


def idea_table(changes: pd.DataFrame, matching: Matching) -> pd.DataFrame:
    return pd.DataFrame(
        [
            row
            for response_id, norm in zip(
                changes["response_id"], changes["norm"], strict=True
            )
            for row in idea_rows(response_id, norm, matching)
        ]
    )


def wood_labeler() -> Labeler:
    colours = load_lexicon(LEXICON, "mentions", ["wood", "other_wood"]).values()
    names = [
        name
        for group in colours
        for colour, aliases in group.items()
        for name in (colour, *aliases)
    ]
    before = "|".join([*names, *JOINERS])
    pattern = re.compile(rf"\b((?:(?:{before})\W+)+)(?:wood(?:en|s)?|planks?|logs?)\b")
    found = labels_of(load_matcher(LEXICON, WOOD))
    return lambda text: {
        label for match in pattern.finditer(text) for label in found(match[1])
    }


def mention_table(answered: pd.DataFrame, mentions: dict[str, Labeler]) -> pd.DataFrame:
    return pd.DataFrame(
        [
            {"response_id": response_id, "kind": kind, "value": value}
            for response_id, norm in zip(
                answered["response_id"], answered["norm"], strict=True
            )
            for kind, labeler in mentions.items()
            for value in sorted(labeler(norm))
        ]
    ).drop_duplicates()


def concept_rows(
    response_id: str, norm: str, concepts: Matcher, lexicon: Concepts
) -> list[dict[str, object]]:
    matches = concepts(norm)
    kept = drop_generic({c for c, _ in matches}, lexicon)
    own: list[dict[str, object]] = [
        {
            "response_id": response_id,
            "concept": c,
            "term": t,
            "realm": lexicon.realm.get(c, DEFAULT_REALM),
        }
        for c, t in matches
        if c in kept
    ]
    return own or [
        {"response_id": response_id, "concept": "*", "term": "", "realm": DEFAULT_REALM}
    ]


def concept_table(requests: pd.DataFrame) -> pd.DataFrame:
    concepts = load_matcher(LEXICON, "concept")
    lexicon = read_yaml(LEXICON / "concepts.yaml", Concepts)
    return pd.DataFrame(
        [
            row
            for response_id, norm in zip(
                requests["response_id"], requests["norm"], strict=True
            )
            for row in concept_rows(response_id, norm, concepts, lexicon)
        ]
    ).drop_duplicates(["response_id", "concept"])


if __name__ == "__main__":
    answers = answer_table(read(RESPONSES))
    matchers = {task: load_matcher(LEXICON, task) for task in TASKS}
    matching = Matching(
        matchers=matchers,
        aspects=labels_of(matchers["aspect"]),
        biomes=labels_of(matchers["biome"]),
        intents=labels_of(matchers["intent"]),
        creatures=labels_of(matchers["creature"]),
        vanilla=set(read_yaml(LEXICON / "entities.yaml", Entities).vanilla),
        mentions={kind: labels_of(load_matcher(LEXICON, kind)) for kind in MENTIONED}
        | {WOOD: wood_labeler()},
        structures=labels_of(load_matcher(LEXICON, "structure")),
    )
    answered = substantive(answers)

    write(ANSWERS, answers.drop(columns="norm"))
    write(IDEAS, idea_table(answered[answered["field"] == CHANGES], matching))
    write(MENTIONS, mention_table(answered, matching.mentions))
    write(CONCEPTS, concept_table(answered[answered["field"] == NEW_BIOME]))
