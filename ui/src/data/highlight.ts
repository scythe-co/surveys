export interface Segment {
  text: string;
  mark?: "word" | "found";
}

const LETTER_OR_DIGIT = "[\\p{L}\\p{N}]";
const BETWEEN_WORDS = "[^\\p{L}\\p{N}]+";

const escapeRegExp = (text: string) => text.replace(/[.*+?^${}()|[\]\\/]/g, "\\$&");

export function highlight(text: string, words: readonly string[], needle: string): Segment[] {
  const phrases = words
    .toSorted((a, b) => b.length - a.length)
    .map((word) => word.split(" ").map(escapeRegExp).join(BETWEEN_WORDS));
  const patterns = [
    ...(needle ? [`(?<found>${escapeRegExp(needle)})`] : []),
    ...(phrases.length
      ? [`(?<!${LETTER_OR_DIGIT})(?:${phrases.join("|")})(?!${LETTER_OR_DIGIT})`]
      : []),
  ];
  if (!patterns.length) return [{ text }];
  const matches = [...text.matchAll(new RegExp(patterns.join("|"), "giu"))];
  const endOf = (match: RegExpExecArray) => match.index + match[0].length;
  const marked = matches.flatMap((match, i): Segment[] => [
    { text: text.slice(i ? endOf(matches[i - 1] ?? match) : 0, match.index) },
    { text: match[0], mark: match.groups?.["found"] ? "found" : "word" },
  ]);
  const last = matches.at(-1);
  return [...marked, { text: text.slice(last ? endOf(last) : 0) }];
}
