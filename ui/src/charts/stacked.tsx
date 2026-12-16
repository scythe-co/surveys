import { sum } from "d3-array";
import { countPairs, type Entry, fraction, type Pair, pairKey, type Sample } from "@/ui/data/tally";
import { count } from "@/ui/format";
import { tooltip } from "@/ui/shell/tooltip";
import { Card } from "@/ui/widgets/card";
import { BarList } from "@/ui/widgets/layout";
import * as style from "@/ui/widgets/style";
import { Swatches } from "./legend";
import { ShareTip } from "./tip";

const LIMIT = 14;

interface StackedOptions<Row> {
  title: string;
  rows: readonly Entry[];
  parts: readonly Entry[];
  pairs: (row: Row) => readonly Pair[];
}

interface Segment {
  part: Entry;
  count: number;
  share: number;
  baseShare: number;
}

export interface Stack {
  row: Entry;
  total: number;
  segments: Segment[];
}

export function stacks<Row>(
  { rows, parts, pairs }: Omit<StackedOptions<Row>, "title">,
  people: readonly Row[],
  baseline: readonly Row[],
  limit: number,
): Stack[] {
  const group = countPairs(people, pairs);
  const base = countPairs(baseline, pairs);
  return rows
    .map((row) => {
      const own = parts.map((part) => group.get(pairKey(row.value, part.value)) ?? 0);
      const theirs = parts.map((part) => base.get(pairKey(row.value, part.value)) ?? 0);
      const total = sum(own);
      const baseTotal = sum(theirs);
      return {
        row,
        total,
        segments: parts.map((part, i) => ({
          part,
          count: own[i] ?? 0,
          share: fraction(own[i] ?? 0, total),
          baseShare: fraction(theirs[i] ?? 0, baseTotal),
        })),
      };
    })
    .filter((stack) => stack.total > 0)
    .toSorted((a, b) => b.total - a.total)
    .slice(0, limit);
}

export const segmentTip = (stack: Stack, segment: Segment, compared: boolean) =>
  tooltip(() => (
    <ShareTip
      title={`${stack.row.label}: ${segment.part.label}`}
      share={{
        count: segment.count,
        n: stack.total,
        share: segment.share,
        base: compared ? segment.baseShare : undefined,
      }}
    />
  ));

function StackSegment({
  stack,
  segment,
  compared,
}: {
  stack: Stack;
  segment: Segment;
  compared: boolean;
}) {
  const tip = segmentTip(stack, segment, compared);
  return (
    <span
      class="h-full min-w-px"
      style={{
        flexGrow: String(segment.count),
        flexBasis: "0",
        background: segment.part.colour ?? "var(--color-accent)",
      }}
      onPointerMove={tip.move}
      onPointerLeave={tip.leave}
    />
  );
}

export function Stacked<Row>({
  title,
  rows,
  parts,
  pairs,
  data: { rows: people, baseline },
}: StackedOptions<Row> & { data: Sample<Row> }) {
  const shown = stacks({ rows, parts, pairs }, people, baseline ?? people, LIMIT);
  const compared = baseline !== undefined;
  return (
    <Card title={title} subtitle={`% of each row (${count(sum(shown, (stack) => stack.total))})`}>
      <Swatches entries={parts} />
      <BarList
        rows={shown}
        render={(stack) => (
          <div key={stack.row.value} class={style.barRow}>
            <span class="truncate text-ink-label">{stack.row.label}</span>
            <span class="flex h-4 gap-px overflow-hidden rounded-sm shadow-outline">
              {stack.segments
                .filter((segment) => segment.count > 0)
                .map((segment) => (
                  <StackSegment
                    key={segment.part.value}
                    stack={stack}
                    segment={segment}
                    compared={compared}
                  />
                ))}
            </span>
            <span class={style.value}>{count(stack.total)}</span>
          </div>
        )}
      />
    </Card>
  );
}
