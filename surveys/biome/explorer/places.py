from functools import cache

from surveys.biome.pipeline.survey import biomes

MERGED_PLACES = {"end": "end", "nether": "nether", "ocean*": "oceans"}
PLACE_REALMS = {"end": "end", "nether": "nether", "oceans": "ocean"}


@cache
def place_of_biome() -> dict[str, str]:
    lexicon = biomes()
    merged = {
        member: place
        for family, place in MERGED_PLACES.items()
        for member in [family, *lexicon.members[family]]
    }
    return {biome: biome for biome in lexicon.biome} | merged


def surfaces() -> list[str]:
    return sorted(set(place_of_biome().values()) - set(MERGED_PLACES.values()))
