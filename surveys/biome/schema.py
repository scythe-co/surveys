from etl.load import Table
from surveys.biome.paths import INPUTS, OUTPUTS, TEXT

CHANGES = "existing_biome_changes"
NEW_BIOME = "new_biome"
CHANGES_QUESTION = "What do you want to see changed about an existing biome/s?"
NEW_BIOME_QUESTION = "Which new biome do you want to see added?"

RAW_RESPONSES = Table(
    INPUTS / "raw/responses.csv", ("Timestamp", CHANGES_QUESTION, NEW_BIOME_QUESTION)
)
RESPONSES = Table(
    OUTPUTS / "responses.csv",
    (
        "response_id",
        "timestamp",
        CHANGES,
        NEW_BIOME,
        "first_choice",
        "second_choice",
        "third_choice",
    ),
)
ANSWERS = Table(TEXT / "answers.csv", ("response_id", "field", "raw", "status"))
IDEAS = Table(
    TEXT / "ideas.csv",
    (
        "response_id",
        "idea",
        "biome",
        "aspect",
        "intent_group",
        "mobs",
        "structures",
        "matched",
    ),
)
MENTIONS = Table(TEXT / "mentions.csv", ("response_id", "kind", "value"))
SIGNATURES = Table(
    TEXT / "signatures.csv",
    ("biome", "word", "count", "fans", "people", "writers"),
)
CONCEPTS = Table(TEXT / "concepts.csv", ("response_id", "concept", "term", "realm"))
BIOME_MAP = Table(OUTPUTS / "pairs/map.csv", ("biome", "dim1", "dim2"))
BIOME_PAIRS = Table(OUTPUTS / "pairs/pairs.csv", ("a", "b", "lift", "z"))
