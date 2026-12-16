from typing import NotRequired, TypedDict


class Entry(TypedDict):
    value: str
    label: str
    colour: NotRequired[str]
    place: NotRequired[str]
    realm: NotRequired[str]
    original: NotRequired[str]
    village: NotRequired[bool]
    vote: NotRequired[str]
    x: NotRequired[float]
    y: NotRequired[float]


class Override(TypedDict, total=False):
    label: str
    colour: str
    realm: str
    original: str
    village: bool
    vote: str


class Labels(TypedDict):
    biome: dict[str, Override]
    place: dict[str, Override]
    realm: dict[str, Override]
    request: dict[str, Override]
    aspect: dict[str, Override]
    concept: dict[str, Override]
    mentions: dict[str, dict[str, Override]]


class Idea(TypedDict):
    aspect: str | None
    kind: str | None
    place: str | None


class Summary(TypedDict):
    loves: list[str]
    asks: list[str]
    aspects: list[str]
    requests: list[str]
    pairs: list[tuple[str, str]]


class Person(Summary):
    id: str
    day: str | None
    picks: list[str | None]
    answered_changes: bool
    answered_new: bool
    changes: str | None
    new_biome: str | None
    ideas: list[Idea]
    wants: list[str]
    change_words: list[str]
    new_words: list[str]
    mentions: dict[str, list[str]]
    mob_places: list[tuple[str, str]]
    villages: list[str]


class Signature(TypedDict):
    biome: str
    word: str
    count: int
    fans: int
    people: int
    writers: int


class Pair(TypedDict):
    a: str
    b: str
    lift: float
