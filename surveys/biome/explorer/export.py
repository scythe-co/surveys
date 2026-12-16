import json
from pathlib import Path

from etl.load import read_rows
from surveys.biome.explorer.people import people
from surveys.biome.explorer.shapes import Pair, Signature
from surveys.biome.explorer.vocab import mention_vocab, vocab
from surveys.biome.schema import BIOME_PAIRS, SIGNATURES

DATA = Path(__file__).with_name("public") / "data"
LINK_THRESHOLD = 3.0


def strong_pairs() -> list[Pair]:
    return [
        Pair(a=row["a"], b=row["b"], lift=float(row["lift"]))
        for row in read_rows(BIOME_PAIRS)
        if abs(float(row["z"])) >= LINK_THRESHOLD
    ]


def signatures() -> list[Signature]:
    return [
        Signature(
            biome=row["biome"],
            word=row["word"],
            count=int(row["count"]),
            fans=int(row["fans"]),
            people=int(row["people"]),
            writers=int(row["writers"]),
        )
        for row in read_rows(SIGNATURES)
    ]


def write(name: str, value: object) -> None:
    with (DATA / name).open("w", encoding="utf-8") as file:
        json.dump(value, file, ensure_ascii=False, separators=(",", ":"))


if __name__ == "__main__":
    DATA.mkdir(parents=True, exist_ok=True)
    write("people.json", people())
    write("vocab.json", {**vocab(), "mentions": mention_vocab()})
    write("pairs.json", strong_pairs())
    write("signatures.json", signatures())
