from etl.load import read, write
from etl.stats import correspondence, indicators, pairs
from surveys.biome.pipeline.survey import favourites
from surveys.biome.schema import BIOME_MAP, BIOME_PAIRS, RESPONSES

MIN_PICKS = 50
MIN_EXPECTED = 10

if __name__ == "__main__":
    chosen = indicators(favourites(read(RESPONSES)))
    popular = chosen[chosen.columns[chosen.sum() >= MIN_PICKS]]
    write(BIOME_PAIRS, pairs(chosen, minimum=MIN_EXPECTED).sort_values("z"))
    write(BIOME_MAP, correspondence(popular).rename_axis("biome").reset_index())
