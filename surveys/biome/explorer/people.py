from collections.abc import Mapping

from etl.load import convert
from surveys.biome.explorer.frames import (
    blanks,
    by_person,
    column,
    concepts,
    distinct,
    grouped,
    ideas,
    mentions,
    placed,
    responses,
    terms,
    village_requests,
)
from surveys.biome.explorer.places import place_of_biome
from surveys.biome.explorer.shapes import Idea, Person, Summary
from surveys.biome.pipeline.survey import change_ideas


def summarize(
    picks: list[str | None], own: list[Idea], place: Mapping[str, str]
) -> Summary:
    return Summary(
        loves=distinct(place.get(pick) if pick else None for pick in picks),
        asks=distinct(idea["place"] for idea in own if idea["kind"] != "keep"),
        aspects=distinct(idea["aspect"] for idea in own),
        requests=distinct(idea["kind"] for idea in own),
        pairs=[
            (idea["place"], idea["aspect"])
            for idea in own
            if idea["place"] and idea["aspect"] and idea["kind"] != "keep"
        ],
    )


def people() -> list[Person]:
    table = responses()
    idea_table = ideas()
    concept_table = concepts()
    term_table = terms()
    own_ideas = by_person(
        column(idea_table, "response_id"),
        [
            Idea(aspect=aspect, kind=kind, place=place)
            for aspect, kind, place in zip(
                blanks(idea_table, "aspect"),
                blanks(idea_table, "kind"),
                blanks(idea_table, "place"),
                strict=True,
            )
        ],
    )
    own_concepts = grouped(concept_table, "concept")
    own_terms = grouped(concept_table, "term")
    change_words = grouped(term_table, "term")
    said = {kind: grouped(table, "value") for kind, table in mentions().items()}
    places = placed(change_ideas(), "mobs")
    villages = grouped(village_requests(), "place")
    own_places = by_person(
        column(places, "response_id"),
        list(zip(column(places, "place"), column(places, "mobs"), strict=True)),
    )
    place = place_of_biome()
    ids = column(table, "response_id")
    days = blanks(table, "day")
    choices = [blanks(table, choice) for choice in ("first", "second", "third")]
    answered_changes = convert(
        table["answered_changes"].tolist(), list[bool], "answered_changes"
    )
    answered_new = convert(table["answered_new"].tolist(), list[bool], "answered_new")
    changes = blanks(table, "changes")
    new_biomes = blanks(table, "new_biome")
    result: list[Person] = []
    for row, person in enumerate(ids):
        picks = [picked[row] for picked in choices]
        own = own_ideas.get(person, [])
        result.append(
            Person(
                id=person,
                day=days[row],
                picks=picks,
                answered_changes=answered_changes[row],
                answered_new=answered_new[row],
                changes=changes[row],
                new_biome=new_biomes[row],
                **summarize(picks, own, place),
                ideas=own,
                wants=distinct(own_concepts.get(person, [])),
                change_words=change_words.get(person, []),
                new_words=own_terms.get(person, []),
                mentions={
                    kind: own_words[person]
                    for kind, own_words in said.items()
                    if person in own_words
                },
                mob_places=own_places.get(person, []),
                villages=villages.get(person, []),
            )
        )
    return result
