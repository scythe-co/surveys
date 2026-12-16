import { sum } from "d3-array";
import { type Entry, fraction, type Sample, type Tally, tally, type Values } from "@/ui/data/tally";
import { count, percent } from "@/ui/format";
import { useRemembered } from "@/ui/shell/remember";
import { tooltip } from "@/ui/shell/tooltip";
import { tw } from "@/ui/tw";
import { Card } from "@/ui/widgets/card";
import type { Option } from "@/ui/widgets/choice";
import { BarList } from "@/ui/widgets/layout";
import * as style from "@/ui/widgets/style";
import { Legend, LegendItem } from "./legend";
import { ShareTip } from "./tip";

const LIMIT = 15;

interface RatesOptions<Row> {
  title: string;
  subtitle: string;
  entries: readonly Entry[];
  values: Values<Row>;
  parts: readonly Option<Values<Row>>[];
  minimum: number;
}

interface Rate {
  entry: Entry;
  count: number;
  n: number;
  share: number;
  base: number;
}

function measure<Row>(
  { entries, values }: RatesOptions<Row>,
  part: Values<Row>,
  data: Sample<Row>,
) {
  const whole = tally(entries, values, data.rows, data.baseline);
  const own = tally(entries, part, data.rows, data.baseline);
  return whole.tallies.map(({ entry, count: n, baseCount }: Tally): Rate => {
    const found = own.byValue.get(entry.value);
    return {
      entry,
      count: found?.count ?? 0,
      n,
      share: fraction(found?.count ?? 0, n),
      base: fraction(found?.baseCount ?? 0, baseCount),
    };
  });
}

function RateRow({
  rate,
  top,
  average,
  compared,
}: {
  rate: Rate;
  top: number;
  average: number;
  compared: boolean;
}) {
  const tip = tooltip(() => (
    <ShareTip
      title={rate.entry.label}
      share={{ ...rate, base: compared ? rate.base : undefined }}
    />
  ));
  return (
    <div class={style.barRow} onPointerMove={tip.move} onPointerLeave={tip.leave}>
      <span class="truncate text-ink-label">{rate.entry.label}</span>
      <span class="relative h-4">
        <span
          class="absolute inset-y-0 left-0 min-w-[3px] rounded-sm shadow-outline"
          style={{
            width: `${(100 * rate.share) / top}%`,
            background: rate.entry.colour ?? "var(--color-accent)",
          }}
        />
        <span
          class="absolute -inset-y-1 border-l-2 border-dashed border-subtle"
          style={{ left: `${(100 * average) / top}%` }}
        />
        {compared ? (
          <span
            class={tw`absolute -top-0.5 -bottom-0.5 w-0.5 rounded-full bg-marker`}
            style={{ left: `calc(${(100 * rate.base) / top}% - 1px)` }}
          />
        ) : null}
      </span>
      <span class={style.value}>{percent(rate.share)}</span>
    </div>
  );
}

export function Rates<Row>({ data, ...options }: RatesOptions<Row> & { data: Sample<Row> }) {
  const { title, subtitle, parts, minimum } = options;
  const [chosen, setChosen] = useRemembered(title, 0);
  const part = parts[chosen]?.value ?? (() => []);
  const rates = measure(options, part, data);
  const compared = data.baseline !== undefined;
  const average = fraction(
    sum(rates, (rate) => rate.count),
    sum(rates, (rate) => rate.n),
  );
  const shown = rates
    .filter((rate) => rate.n >= minimum)
    .toSorted((a, b) => b.share - a.share)
    .slice(0, LIMIT);
  const top = Math.max(
    average,
    ...shown.map((rate) => Math.max(rate.share, compared ? rate.base : 0)),
    Number.EPSILON,
  );
  return (
    <Card
      title={title}
      subtitle={subtitle}
      actions={
        <select
          class={style.select}
          aria-label={title}
          onChange={(event) => setChosen(event.currentTarget.selectedIndex)}
        >
          {parts.map((option, i) => (
            <option key={option.label} selected={i === chosen}>
              {option.label}
            </option>
          ))}
        </select>
      }
    >
      <Legend>
        <LegendItem mark="baseline" label={`Average (${percent(average)})`} />
      </Legend>
      <BarList
        rows={shown}
        render={(rate) => (
          <RateRow
            key={rate.entry.value}
            rate={rate}
            top={top}
            average={average}
            compared={compared}
          />
        )}
        message={`Too few (${count(minimum)}+ required)`}
      />
    </Card>
  );
}
