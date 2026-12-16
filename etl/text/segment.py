import re
from collections.abc import Callable, Iterator

BOUNDARY = re.compile(
    r"\n+|(?<=[.!?;:])\s+|(?:^|\s)\d+[.)]\s+|\s+-\s+|,\s*"
    r"|\s+(?:and also|as well as|additionally|lastly|and|also|plus|or)\s+"
)


def parts(text: str) -> Iterator[tuple[int, int]]:
    start = 0
    for match in BOUNDARY.finditer(text):
        if match.start() > start:
            yield start, match.start()
        start = match.end()
    if start < len(text):
        yield start, len(text)


def segment(
    text: str, topics: Callable[[str], set[str]], is_request: Callable[[str], set[str]]
) -> list[tuple[int, int]]:
    spans: list[tuple[int, int]] = []
    seen: set[str] = set()
    for start, end in parts(text):
        piece = text[start:end]
        found = topics(piece)
        if not spans or (found - seen and is_request(piece)):
            spans.append((start, end))
            seen = set(found)
        else:
            spans[-1] = (spans[-1][0], end)
            seen |= found
    return spans
