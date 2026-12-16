import type { Entry, Pair, Sample } from "@/ui/data/tally";
import { count } from "@/ui/format";
import { tw } from "@/ui/tw";
import { Card } from "@/ui/widgets/card";
import { BarList } from "@/ui/widgets/layout";
import { Swatches } from "./legend";
import { SideBar, Sides } from "./sides";
import { type Stack, segmentTip, stacks } from "./stacked";

const LIMIT = 15;

interface DivergingOptions<Row> {
  title: string;
  rows: readonly Entry[];
  left: Entry;
  right: Entry;
  pairs: (row: Row) => readonly Pair[];
}

function Side({ stack, side, compared }: { stack: Stack; side: number; compared: boolean }) {
  const segment = stack.segments[side];
  if (!segment) return null;
  return (
    <SideBar
      share={segment.share}
      colour={segment.part.colour}
      tip={segmentTip(stack, segment, compared)}
    />
  );
}

export function Diverging<Row>({
  title,
  rows,
  left,
  right,
  pairs,
  data: { rows: people, baseline },
}: DivergingOptions<Row> & { data: Sample<Row> }) {
  const parts = [left, right];
  const shown = stacks({ rows, parts, pairs }, people, baseline ?? people, LIMIT);
  const compared = baseline !== undefined;
  return (
    <Card title={title} subtitle="% of each row">
      <Swatches entries={parts} />
      <BarList
        rows={shown}
        render={(stack) => (
          <div
            key={stack.row.value}
            class={tw`grid grid-cols-[min(11rem,30%)_1fr_1fr_auto] items-center gap-x-hair text-md`}
          >
            <span class="truncate pr-cluster text-ink-label">{stack.row.label}</span>
            <Sides
              left={<Side stack={stack} side={0} compared={compared} />}
              right={<Side stack={stack} side={1} compared={compared} />}
            />
            <span class="min-w-[5em] pl-cluster text-right font-medium tabular-nums">
              {stack.segments.map((segment) => count(segment.count)).join(" / ")}
            </span>
          </div>
        )}
      />
    </Card>
  );
}
