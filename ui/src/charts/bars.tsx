import {
  at,
  type Entry,
  emptyTally,
  type Sample,
  type Tally,
  tally,
  type Values,
} from "@/ui/data/tally";
import { count, percent } from "@/ui/format";
import { useRemembered } from "@/ui/shell/remember";
import { tooltip } from "@/ui/shell/tooltip";
import { tw } from "@/ui/tw";
import { Card } from "@/ui/widgets/card";
import { Choice, type Option } from "@/ui/widgets/choice";
import { BarList } from "@/ui/widgets/layout";
import { LiftMark } from "@/ui/widgets/lift";
import * as style from "@/ui/widgets/style";
import { Legend, legendKey, Swatches } from "./legend";
import { ShareTip } from "./tip";

type Rank = "share" | "lift";

export interface BarsOptions<Row> {
  title: string;
  entries: readonly Entry[];
  values: Values<Row>;
  split?: number;
  limit?: number;
  minimum?: number;
  ascending?: boolean;
  counts?: boolean;
  legend?: readonly Entry[];
  within?: string;
  onSelect?: (value: string) => void;
}

interface BarsData<Row> extends Sample<Row> {
  selected?: ReadonlySet<string>;
  excluded?: ReadonlySet<string>;
}

interface Focus {
  tally: Tally;
  position: number;
}

const FADES = [1, 0.55, 0.25];
const fade = (position: number) => FADES[Math.min(position, FADES.length - 1)] ?? 1;

type Order = number | undefined;

const ranking =
  (sorted: ReadonlyMap<string, Tally> | undefined, byLift: boolean) =>
  (a: Tally, b: Tally): number => {
    if (sorted)
      return (
        (sorted.get(b.entry.value)?.count ?? 0) - (sorted.get(a.entry.value)?.count ?? 0) ||
        b.share - a.share
      );
    if (byLift) return (b.lift ?? 0) - (a.lift ?? 0);
    return b.share - a.share || b.baseShare - a.baseShare;
  };

const togglePosition = (order: Order, position: number) =>
  order === position ? undefined : position;

const RANKS: readonly Option<Rank>[] = [
  { value: "share", label: "Share" },
  { value: "lift", label: "Lift" },
];

interface BarsState {
  order: Order;
  rank: Rank;
}

interface Part {
  position: number;
  size: number;
}

interface Bar {
  share: Tally;
  parts: readonly Part[];
  top: number;
  n: number;
  compared: boolean;
  selected: boolean;
  focus: Focus | undefined;
  counts: boolean;
}

const colourOf = (share: Tally) => share.entry.colour ?? "var(--color-accent)";

function BarTip({ bar: { share, parts, n, compared } }: { bar: Bar }) {
  return (
    <ShareTip
      title={share.entry.label}
      share={{
        count: share.count,
        n,
        share: share.share,
        base: compared ? share.baseShare : undefined,
      }}
      extra={
        parts.length ? (
          <>
            <br />
            {parts.map(({ position, size }) => `#${position + 1}: ${count(size)}`).join(", ")}
          </>
        ) : null
      }
    />
  );
}

function BarLabel({ bar: { share, selected } }: { bar: Bar }) {
  return (
    <span
      class={`${selected ? tw`font-bold text-ink-strong` : tw`text-ink-label group-hover/bar:text-ink-strong`} truncate`}
    >
      {share.entry.label}
    </span>
  );
}

function BarTrack({ bar: { share, parts, top, compared } }: { bar: Bar }) {
  return (
    <span class="relative h-4">
      <span
        class="absolute inset-y-0 left-0 flex min-w-[3px] overflow-hidden rounded-sm shadow-outline transition-[width]"
        style={{
          width: `${(100 * share.share) / top}%`,
          background: parts.length ? undefined : colourOf(share),
        }}
      >
        {parts.map(({ position, size }) => (
          <span
            key={position}
            class="basis-0"
            style={{
              flexGrow: String(size),
              opacity: String(fade(position)),
              background: colourOf(share),
            }}
          />
        ))}
      </span>
      {compared ? (
        <span
          class="absolute -top-0.5 -bottom-0.5 w-0.5 rounded-full bg-marker"
          style={{ left: `calc(${(100 * share.baseShare) / top}% - 1px)` }}
        />
      ) : null}
    </span>
  );
}

function BarValue({ bar: { share, focus, compared, counts } }: { bar: Bar }) {
  const shown = focus?.tally ?? share;
  return (
    <span class={`${style.value} inline-flex items-center justify-end gap-item`}>
      {focus ? (
        <span
          class="size-2.5 rounded-xs shadow-outline"
          title={`#${focus.position + 1} share`}
          style={{ background: colourOf(share), opacity: String(fade(focus.position)) }}
        />
      ) : null}
      {counts ? count(shown.count) : percent(shown.share)}
      {compared ? <LiftMark value={shown.lift} /> : null}
    </span>
  );
}

function BarRow({ row, onSelect }: { row: Bar; onSelect: ((value: string) => void) | undefined }) {
  const tip = tooltip(() => <BarTip bar={row} />);
  const content = (
    <>
      <BarLabel bar={row} />
      <BarTrack bar={row} />
      <BarValue bar={row} />
    </>
  );
  return onSelect ? (
    <button
      class={`${style.barRow} group/bar w-full cursor-pointer border-0 bg-transparent p-0 text-left leading-normal`}
      type="button"
      aria-pressed={row.selected}
      data-key={row.share.entry.value}
      onClick={() => onSelect(row.share.entry.value)}
      onPointerMove={tip.move}
      onPointerLeave={tip.leave}
    >
      {content}
    </button>
  ) : (
    <div class={style.barRow} onPointerMove={tip.move} onPointerLeave={tip.leave}>
      {content}
    </div>
  );
}

function Sorters({
  positions,
  order,
  pick,
}: {
  positions: readonly number[];
  order: Order;
  pick: (position: number) => void;
}) {
  return positions.length ? (
    <Legend>
      {positions.map((position) => (
        <button
          key={position}
          class="inline-flex h-compact cursor-pointer items-center rounded-full border border-transparent bg-transparent pr-cluster pl-item hover:border-control-border aria-pressed:border-accent aria-pressed:bg-accent-wash aria-pressed:font-bold aria-pressed:text-ink-strong"
          type="button"
          title={`Sort by #${position + 1}`}
          aria-pressed={order === position}
          onClick={() => pick(position)}
        >
          <span class={legendKey("fill")} style={{ opacity: String(fade(position)) }} />#
          {position + 1}
        </button>
      ))}
    </Legend>
  ) : null;
}

export function Bars<Row>({
  title,
  entries,
  values,
  split = 0,
  limit = 15,
  minimum = 10,
  ascending = false,
  counts = false,
  legend,
  within,
  onSelect,
  data,
}: BarsOptions<Row> & { data: BarsData<Row> }) {
  const [state, setState] = useRemembered<BarsState>(title, { order: undefined, rank: "share" });
  const positions = Array.from({ length: split }, (_, position) => position);
  const { rows, baseline } = data;
  const compared = baseline !== undefined;
  const rank = compared ? state.rank : "share";
  const { order } = state;
  const selected = data.selected ?? new Set<string>();
  const excluded = data.excluded ?? new Set<string>();
  const result = tally(
    entries.filter((entry) => !excluded.has(entry.value)),
    values,
    rows,
    baseline,
  );
  const byPosition = positions.map(
    (position) => tally(entries, at(values, position), rows, baseline).byValue,
  );
  const sorted = order === undefined ? undefined : byPosition[order];
  const byLift = !sorted && rank === "lift" && compared;
  const ranked = (
    byLift ? result.tallies.filter((t) => t.count >= minimum && t.lift !== null) : result.tallies
  ).toSorted(ranking(sorted, !!byLift));
  const shown = (ascending ? ranked.toReversed() : ranked).slice(0, limit);
  const top = Math.max(
    ...shown.map((t) => Math.max(t.share, compared ? t.baseShare : 0)),
    Number.EPSILON,
  );
  const focus = (share: Tally): Focus | undefined =>
    order === undefined
      ? undefined
      : { tally: sorted?.get(share.entry.value) ?? emptyTally(share.entry), position: order };
  const of = counts ? "of" : "% of";
  const base = within ? `${of} ${within} (${count(result.n)})` : `${of} ${count(result.n)}`;
  const subtitle = order === undefined ? base : `${base}, by #${order + 1}`;
  const message = result.n ? `Too few (${minimum}+ required)` : "No data";
  return (
    <Card
      title={title}
      subtitle={subtitle}
      actions={
        <Choice
          options={RANKS}
          current={rank}
          pick={(next) => setState((current) => ({ ...current, rank: next }))}
          size="sm"
          inert={!compared}
        />
      }
    >
      {legend ? <Swatches entries={legend} /> : null}
      <Sorters
        positions={positions}
        order={order}
        pick={(position) =>
          setState((current) => ({ ...current, order: togglePosition(current.order, position) }))
        }
      />
      <BarList
        rows={shown}
        render={(share) => (
          <BarRow
            key={share.entry.value}
            onSelect={onSelect}
            row={{
              share,
              parts: byPosition.map((placed, position) => ({
                position,
                size: placed.get(share.entry.value)?.count ?? 0,
              })),
              top,
              n: result.n,
              compared,
              selected: selected.has(share.entry.value),
              focus: focus(share),
              counts,
            }}
          />
        )}
        message={message}
      />
    </Card>
  );
}
