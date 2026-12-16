import { rollup } from "d3-array";

export function fraction(part: number, whole: number): number {
  return whole ? part / whole : 0;
}

function ratio(value: number, base: number): number | null {
  return base ? value / base : null;
}

export interface Entry {
  value: string;
  label: string;
  colour?: string;
}

export interface Tally {
  entry: Entry;
  count: number;
  share: number;
  baseCount: number;
  baseShare: number;
  lift: number | null;
}

interface Tallies {
  n: number;
  tallies: Tally[];
  byValue: ReadonlyMap<string, Tally>;
}

export interface Sample<Row> {
  rows: readonly Row[];
  baseline?: readonly Row[] | undefined;
}

export type Values<Row> = (row: Row) => readonly (string | null)[];

export const countEach = <Row, Key>(
  rows: readonly Row[],
  keys: (row: Row) => readonly Key[],
): Map<Key, number> =>
  rollup(
    rows.flatMap((row) => [...new Set(keys(row))]),
    (found) => found.length,
    (key) => key,
  );

export type Pair = readonly [string, string];

export interface Link {
  a: string;
  b: string;
  lift: number;
}

export const combinations = (values: readonly (string | null)[]): Pair[] => {
  const own = [...new Set(values.flatMap((value) => value ?? []))].toSorted();
  return own.flatMap((a, i) => own.slice(i + 1).map((b) => [a, b] as const));
};

export const pairKey = (a: string, b: string) => `${a}|${b}`;

export const countPairs = <Row>(rows: readonly Row[], pairs: (row: Row) => readonly Pair[]) =>
  countEach(rows, (row) => pairs(row).map(([a, b]) => pairKey(a, b)));

const counts = <Row>(rows: readonly Row[], values: Values<Row>) =>
  countEach(rows, (row) => values(row).filter((value) => value !== null));

export const emptyTally = (entry: Entry): Tally => ({
  entry,
  count: 0,
  share: 0,
  baseCount: 0,
  baseShare: 0,
  lift: null,
});

export function tally<Row>(
  entries: readonly Entry[],
  values: Values<Row>,
  rows: readonly Row[],
  baseline: readonly Row[] = rows,
): Tallies {
  const group = counts(rows, values);
  const base = counts(baseline, values);
  const tallies = entries.flatMap((entry): Tally[] => {
    const count = group.get(entry.value) ?? 0;
    const baseCount = base.get(entry.value) ?? 0;
    if (!count && !baseCount) return [];
    const share = fraction(count, rows.length);
    const baseShare = fraction(baseCount, baseline.length);
    return [{ entry, count, share, baseCount, baseShare, lift: ratio(share, baseShare) }];
  });
  return { n: rows.length, tallies, byValue: new Map(tallies.map((t) => [t.entry.value, t])) };
}

export function at<Row>(values: Values<Row>, position: number): Values<Row> {
  return (row) => [values(row)[position] ?? null];
}
