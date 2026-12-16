import {
  combinations,
  countPairs,
  type Entry,
  type Link,
  pairKey,
  type Values,
} from "@/ui/data/tally";
import { count, lift } from "@/ui/format";
import { tooltip } from "@/ui/shell/tooltip";
import { tw } from "@/ui/tw";
import { Card } from "@/ui/widgets/card";
import { BarList } from "@/ui/widgets/layout";
import { EVERYONE, Legend, LegendItem } from "./legend";
import { SideBar, Sides } from "./sides";

const EACH = 10;

interface LiftsOptions<Row> {
  title: string;
  entries: readonly Entry[];
  values: Values<Row>;
  pairs: readonly Link[];
}

interface Ranked {
  key: string;
  label: string;
  lift: number;
  count: number;
}

function ranked<Row>(
  rows: readonly Row[],
  { entries, values, pairs }: Omit<LiftsOptions<Row>, "title">,
): Ranked[] {
  const labels = new Map(entries.map((entry) => [entry.value, entry.label]));
  const counts = countPairs(rows, (row) => combinations(values(row)));
  const sorted = pairs
    .map(({ a, b, lift: ratio }) => ({
      key: pairKey(a, b),
      label: `${labels.get(a) ?? a} × ${labels.get(b) ?? b}`,
      lift: ratio,
      count: counts.get(a < b ? pairKey(a, b) : pairKey(b, a)) ?? 0,
    }))
    .toSorted((x, y) => y.lift - x.lift);
  return [
    ...sorted.filter((pair) => pair.lift > 1).slice(0, EACH),
    ...sorted.filter((pair) => pair.lift < 1).slice(-EACH),
  ];
}

const strength = (pair: Ranked) => Math.abs(Math.log2(pair.lift));

function LiftRow({ pair, top }: { pair: Ranked; top: number }) {
  const tip = tooltip(() => (
    <>
      <b>{pair.label}</b>
      <br />
      {lift(pair.lift)} as often as chance
      <br />
      {count(pair.count)}, {count(Math.round(pair.count / pair.lift))} by chance
    </>
  ));
  const bar = (
    <SideBar
      share={strength(pair) / top}
      colour={pair.lift > 1 ? "var(--color-blue-border)" : "var(--color-red-border)"}
    />
  );
  return (
    <div
      class={tw`grid grid-cols-[min(17rem,50%)_1fr_1fr_auto] items-center text-md`}
      onPointerMove={tip.move}
      onPointerLeave={tip.leave}
    >
      <span class="truncate pr-cluster text-ink-label">{pair.label}</span>
      <Sides left={pair.lift < 1 ? bar : null} right={pair.lift > 1 ? bar : null} />
      <span class="min-w-[3.5em] pl-cluster text-right font-medium tabular-nums">
        {lift(pair.lift)}
      </span>
    </div>
  );
}

export function Lifts<Row>({
  title,
  data: { rows },
  ...options
}: LiftsOptions<Row> & { data: { rows: readonly Row[] } }) {
  const shown = ranked(rows, options);
  const top = Math.max(...shown.map(strength), Number.EPSILON);
  return (
    <Card title={title} subtitle={`${EVERYONE} (${count(rows.length)})`}>
      <Legend>
        <LegendItem mark="more" label="> chance" />
        <LegendItem mark="less" label="< chance" />
      </Legend>
      <BarList rows={shown} render={(pair) => <LiftRow key={pair.key} pair={pair} top={top} />} />
    </Card>
  );
}
