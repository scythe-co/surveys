from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
BIOME = ROOT / "biome"
INPUTS = BIOME / "data/inputs"
OUTPUTS = BIOME / "data/outputs"
TEXT = OUTPUTS / "text"
LEXICON = BIOME / "lexicon"
