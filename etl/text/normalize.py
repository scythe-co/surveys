import re

import snowballstemmer

SUBSTANTIVE = "substantive"
STEMMER = snowballstemmer.stemmer("english")

PLURAL = re.compile(r"(?<=\w\w)(?:ies|(?<=ch)es|(?<=sh)es|(?<=x)es|(?<!s)s)$")

CONTRACTIONS = [
    (r"\bcan'?t\b", "can not"),
    (r"\bwon't\b", "will not"),
    (r"\b(do|does|did|is|are|was|were|should|would|could|have|has)n'?t\b", r"\1 not"),
    (r"'re\b", " are"),
    (r"'ve\b", " have"),
    (r"'ll\b", " will"),
    (r"'d\b", " would"),
    (r"\bi'?m\b", "i am"),
    (r"\btheyre\b", "they are"),
    (r"\b(there|that)'?s\b", r"\1 is"),
]

FILLER = (
    r"( (tbh|lol|lmao|really|realy|honestly|homestly|much|at all|i guess|sorry"
    r"|tho|though|man|bro|yet|either|so far|currently|rn|lwk|right now"
    r"|at the moment))*"
)

SATISFIED = (
    r"(i like them( all)?( (as|how) they are)?"
    r"|(they|all|all of them) are (all )?(fine|good|perfect|great)"
    r"( (as is|enough|as they are))?"
    r"|there is enough( as is)?|i want them to stay the same"
    r"|i would be fine with anything)"
)

LOW_INFO = re.compile(
    r"(i )?(am )?(do not know|idk|idc|dunno|not sure|unsure|no idea|no clue|n a|na"
    r"|no (preference|opinion)|do not care|do not gaf|yes|ok|you choose"
    r"|nothing (i can think of|comes( straight)? to mind))" + FILLER
)

KEEP_AS_IS = re.compile(
    rf"((no|nope|nah|none|nothing|no notes)"
    rf"( (i would change|to change|changes?( needed)?|particularly))?{FILLER}"
    rf"( {SATISFIED})?|(i think )?(it is |its )?{SATISFIED})" + FILLER
)


def normalize(text: str) -> str:
    text = text.lower().replace("\u2019", "'").replace("\u2018", "'")
    text = re.sub(r"[\u201c\u201d]", '"', text)
    for pattern, replacement in CONTRACTIONS:
        text = re.sub(pattern, replacement, text)
    text = re.sub(r"[^\S\n]+", " ", text)
    return re.sub(r" ?\n\s*", "\n", text).strip()


def simplify(text: str) -> str:
    return re.sub(r"\s+", " ", re.sub(r"[\W_]+", " ", text)).strip()


def answer_status(text: str) -> str:
    if not text.strip():
        return "empty"
    simple = simplify(normalize(text))
    if not simple or LOW_INFO.fullmatch(simple):
        return "low_info"
    if KEEP_AS_IS.fullmatch(simple):
        return "keep_as_is"
    return SUBSTANTIVE


def tokenize(text: str) -> list[str]:
    return re.findall(r"[^\W\d_]+|\d+", text)


def singular(tokens: list[str]) -> list[str]:
    return [PLURAL.sub(lambda m: "y" if m[0] == "ies" else "", t) for t in tokens]


def stem(tokens: list[str]) -> list[str]:
    return [
        "number" if token.isdigit() else token for token in STEMMER.stemWords(tokens)
    ]
