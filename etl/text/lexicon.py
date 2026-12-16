from collections.abc import Callable, Collection, Iterable, Mapping
from pathlib import Path
from typing import TypeAlias

import msgspec

from etl.load import convert, read_yaml
from etl.text.normalize import normalize, singular, stem, tokenize

Lexicon: TypeAlias = dict[str, dict[str, list[str]]]
Key: TypeAlias = tuple[str, str]
Index: TypeAlias = dict[tuple[str, ...], Key]
Mention: TypeAlias = tuple[int, int, str, str]
Matcher: TypeAlias = Callable[[str], list[tuple[str, str]]]
Labeler: TypeAlias = Callable[[str], set[str]]
Reduce: TypeAlias = Callable[[list[str]], list[str]]


def surface(canonical: str) -> list[str]:
    return [] if canonical.endswith("*") else [canonical.replace("_", " ")]


def aliases(lexicon: Lexicon, groups: Iterable[str]) -> dict[Key, list[str]]:
    return {
        (group, canonical): [*surface(canonical), *values]
        for group in groups
        for canonical, values in lexicon[group].items()
    }


def terms(alias: str, reduce: Reduce) -> tuple[str, ...]:
    stems = reduce(tokenize(normalize(alias)))
    return tuple(stems[1:] if stems[:1] == ["the"] else stems)


def build_index(lexicon: Lexicon, groups: Iterable[str], reduce: Reduce) -> Index:
    return {
        terms(alias, reduce): key
        for key, values in aliases(lexicon, groups).items()
        for alias in values
    }


def find_mentions(stems: list[str], index: Index) -> list[Mention]:
    longest = max(map(len, index))
    mentions: list[Mention] = []
    start = 0
    while start < len(stems):
        for length in range(min(longest, len(stems) - start), 0, -1):
            key = index.get(tuple(stems[start : start + length]))
            if key:
                mentions.append((start, start + length, *key))
                start += length
                break
        else:
            start += 1
    return mentions


def matcher(
    lexicon: Lexicon, labels: Mapping[str, str | None], reduce: Reduce
) -> Matcher:
    index = build_index(lexicon, labels, reduce)

    def match(text: str) -> list[tuple[str, str]]:
        tokens = tokenize(text)
        return [
            (label.format(canonical), " ".join(tokens[start:end]))
            for start, end, group, canonical in find_mentions(reduce(tokens), index)
            if (label := labels[group])
        ]

    return match


def labels_of(match: Matcher) -> Labeler:
    return lambda text: {label for label, _ in match(text)}


class Task(msgspec.Struct):
    lexicons: list[str]
    labels: dict[str, str | None]
    exact: bool = False


def load_lexicon(lexicon_dir: Path, name: str, groups: Collection[str]) -> Lexicon:
    raw = read_yaml(lexicon_dir / f"{name}.yaml", dict[str, object])
    return {
        group: convert(entries, dict[str, list[str]], f"{name}.yaml: {group}")
        for group, entries in raw.items()
        if group in groups
    }


def load_matcher(lexicon_dir: Path, task: str) -> Matcher:
    tasks = read_yaml(lexicon_dir / "matchers.yaml", dict[str, object])
    config = convert(tasks[task], Task, f"matchers.yaml: {task}")
    lexicon = {
        group: entries
        for name in config.lexicons
        for group, entries in load_lexicon(lexicon_dir, name, config.labels).items()
    }
    return matcher(lexicon, config.labels, singular if config.exact else stem)
