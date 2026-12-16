from collections import Counter, defaultdict

import msgspec
import pandas as pd

from etl.load import read, read_yaml, write
from etl.stats import distinctive, indicators
from etl.text.normalize import normalize, stem, tokenize
from surveys.biome.paths import LEXICON
from surveys.biome.pipeline.survey import favourites, substantive
from surveys.biome.schema import ANSWERS, RESPONSES, SIGNATURES

MIN_FANS = 100
MIN_PEOPLE = 12
MIN_USES = 7
MIN_SCORE = 4.0
TOP = 5


class Fillers(msgspec.Struct):
    fillers: list[str]


def spellings(tokens: pd.Series) -> dict[str, str]:
    seen: defaultdict[str, Counter[str]] = defaultdict(Counter)
    for words in tokens:
        for word, root in zip(words, stem(words), strict=True):
            seen[root][word] += 1
    return {root: words.most_common(1)[0][0] for root, words in seen.items()}


def signature_rows(
    biome: str, members: pd.Series, items: pd.DataFrame, words: dict[str, str]
) -> list[dict[str, object]]:
    uses = items.loc[members].sum()
    people = items.sum()
    scores = distinctive(items, members)
    named = stem(biome.split("_"))
    strong = scores[
        (scores >= MIN_SCORE) & (uses >= MIN_USES) & ~scores.index.isin(named)
    ]
    return [
        {
            "biome": biome,
            "word": words[root],
            "count": uses[root],
            "fans": members.sum(),
            "people": people[root],
            "writers": len(items),
        }
        for root in strong.sort_values(ascending=False).index[:TOP]
    ]


if __name__ == "__main__":
    answers = substantive(read(ANSWERS))
    texts = answers.groupby("response_id")["raw"].agg("\n".join).map(normalize)
    tokens = texts.map(tokenize)
    roots = tokens.map(stem).map(set)
    common = Counter(root for own in roots for root in own)
    fillers = read_yaml(LEXICON / "fillers.yaml", Fillers).fillers
    kept = {root for root, people in common.items() if people >= MIN_PEOPLE}
    items = indicators(roots.map(kept.difference(stem(fillers)).intersection))
    fans = indicators(favourites(read(RESPONSES))).loc[items.index] > 0
    names = spellings(tokens)
    write(
        SIGNATURES,
        pd.DataFrame(
            [
                row
                for biome in fans.columns[fans.sum() >= MIN_FANS]
                for row in signature_rows(biome, fans[biome], items, names)
            ]
        ),
    )
