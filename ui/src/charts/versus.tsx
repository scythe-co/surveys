import {
  type Entry,
  emptyTally,
  fraction,
  type Sample,
  type Tally,
  tally,
  type Values,
} from "@/ui/data/tally";
import { count } from "@/ui/format";
import { tooltip } from "@/ui/shell/tooltip";
import { tw } from "@/ui/tw";
import { Card } from "@/ui/widgets/card";
import { BarList } from "@/ui/widgets/layout";
import { SideBar, Sides } from "./sides";
import { ShareTip } from "./tip";

const LIMIT = 15;

interface VersusOptions<Row> {
  title: string;
  pairs: readonly (readonly [Entry, Entry])[];
  values: Values<Row>;
}

interface Match {
  left: Tally;
  right: Tally;
  total: number;
}

interface SideProps {
  own: Tally;
  total: number;
  n: number;
  compared: boolean;
}

function Side({ own, total, n, compared }: SideProps) {
  const tip = tooltip(() => (
    <ShareTip
      title={own.entry.label}
      share={{
        count: own.count,
        n,
        share: own.share,
        base: compared ? own.baseShare : undefined,
      }}
    />
  ));
  return (
    <SideBar share={fraction(own.count, total)} colour={own.entry.colour} tip={tip} outlined />
  );
}

const label = (own: Tally, other: Tally) =>
  own.count > other.count ? tw`truncate font-medium text-ink-strong` : tw`truncate text-ink-label`;

export function Versus<Row>({
  title,
  pairs,
  values,
  data: { rows, baseline },
}: VersusOptions<Row> & { data: Sample<Row> }) {
  const { n, byValue } = tally([...new Set(pairs.flat())], values, rows, baseline);
  const compared = baseline !== undefined;
  const shown = pairs
    .map(([a, b]): Match => {
      const left = byValue.get(a.value) ?? emptyTally(a);
      const right = byValue.get(b.value) ?? emptyTally(b);
      return { left, right, total: left.count + right.count };
    })
    .filter((match) => match.total > 0)
    .toSorted((x, y) => y.total - x.total)
    .slice(0, LIMIT);
  return (
    <Card title={title} subtitle="% of each pair">
      <BarList
        rows={shown}
        render={({ left, right, total }) => (
          <div
            key={`${left.entry.value} ${right.entry.value}`}
            class={tw`grid grid-cols-[minmax(0,1fr)_3.5em_minmax(0,1fr)_minmax(0,1fr)_3.5em_minmax(0,1.8fr)] items-center text-md`}
          >
            <span class={label(left, right)}>{left.entry.label}</span>
            <span class="pr-item text-right tabular-nums">{count(left.count)}</span>
            <Sides
              left={<Side own={left} total={total} n={n} compared={compared} />}
              right={<Side own={right} total={total} n={n} compared={compared} />}
            />
            <span class="pl-item tabular-nums">{count(right.count)}</span>
            <span class={label(right, left)}>{right.entry.label}</span>
          </div>
        )}
      />
    </Card>
  );
}
