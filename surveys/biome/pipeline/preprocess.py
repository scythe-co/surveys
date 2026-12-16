from etl.load import read, write
from etl.transform import parse_form_timestamps, ranking_grid
from surveys.biome.schema import (
    CHANGES,
    CHANGES_QUESTION,
    NEW_BIOME,
    NEW_BIOME_QUESTION,
    RAW_RESPONSES,
    RESPONSES,
)

RANKS = {
    "First Choice": "first_choice",
    "Second Choice": "second_choice",
    "Third Choice": "third_choice",
}

if __name__ == "__main__":
    df = read(RAW_RESPONSES)
    df = parse_form_timestamps(df)
    df.insert(0, "response_id", range(len(df)))

    df = df.rename(
        columns={
            "Timestamp": "timestamp",
            CHANGES_QUESTION: CHANGES,
            NEW_BIOME_QUESTION: NEW_BIOME,
        }
    )
    df = ranking_grid(df, RANKS)
    write(RESPONSES, df)
