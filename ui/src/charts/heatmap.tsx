import {
  combinations,
  countPairs,
  type Entry,
  fraction,
  pairKey,
  type Sample,
  type Tally,
  tally,
  type Values,
} from "@/ui/data/tally";
import { count } from "@/ui/format";
import { css, PLOT, type Pointer, text, textWidth, useEChart, useWidth } from "@/ui/shell/echart";
import { Card } from "@/ui/widgets/card";
import { Legend, legendKey } from "./legend";
import { ShareTip } from "./tip";

const SMALLEST = 11;
const LARGEST = 13;
const FAINTEST = 0.15;
const GAP = 4;

interface HeatmapOptions<Row> {
  title: string;
  entries: readonly Entry[];
  values: Values<Row>;
}

interface Cell {
  id: string;
  x: number;
  y: number;
  label: string;
  count: number;
}

interface HeatmapModel {
  n: number;
  entries: readonly Entry[];
  cells: ReadonlyMap<string, Cell>;
}

const popular = (a: Tally, b: Tally) => b.baseCount - a.baseCount;

function model<Row>(
  { rows, baseline }: Sample<Row>,
  { entries, values }: HeatmapOptions<Row>,
): HeatmapModel {
  const { n, tallies } = tally(entries, values, rows, baseline);
  const ordered = tallies.toSorted(popular).map((found) => found.entry);
  const counts = countPairs(rows, (row) => combinations(values(row)));
  const cells = ordered.flatMap((down, y) =>
    ordered.slice(0, y).map((across, x): Cell => {
      const id =
        across.value < down.value
          ? pairKey(across.value, down.value)
          : pairKey(down.value, across.value);
      return { id, x, y, label: `${across.label} × ${down.label}`, count: counts.get(id) ?? 0 };
    }),
  );
  return { n, entries: ordered, cells: new Map(cells.map((cell) => [cell.id, cell])) };
}

const depth = (counted: number, peak: number) =>
  counted ? FAINTEST + (1 - FAINTEST) * Math.sqrt(counted / peak) : 0;

function draw({ entries, cells }: HeatmapModel, width: number) {
  if (!entries.length) return undefined;
  const shown = [...cells.values()];
  const peak = Math.max(...shown.map((cell) => cell.count), 1);
  const labels = GAP + Math.max(...entries.map((entry) => textWidth(entry.label, 11)));
  const size = Math.min(Math.max((width - labels) / entries.length, SMALLEST), LARGEST);
  const side = size * entries.length;
  const axis = { type: "category", data: entries.map((entry) => entry.value), show: false };
  return {
    height: side,
    minWidth: side + labels,
    option: {
      animation: false,
      grid: { left: 0, top: 0, width: side, height: side },
      visualMap: {
        show: false,
        min: 0,
        max: 1,
        dimension: 2,
        seriesIndex: 0,
        inRange: { color: [css("--color-ground"), css("--color-accent")] },
      },
      xAxis: axis,
      yAxis: { ...axis, inverse: true },
      series: [
        {
          type: "heatmap",
          cursor: "default",
          itemStyle: { borderColor: css("--color-surface"), borderWidth: 1 },
          emphasis: { itemStyle: { borderColor: css("--color-ink-strong"), borderWidth: 1 } },
          data: shown.map(({ id, x, y, count: counted }) => ({
            id,
            value: [x, y, depth(counted, peak)],
          })),
        },
        {
          type: "scatter",
          silent: true,
          symbolSize: 0,
          data: entries.map((entry, i) => ({
            value: [i, i],
            label: {
              show: true,
              position: "right",
              distance: GAP - size / 2,
              formatter: entry.label,
              ...text(11),
            },
          })),
        },
      ],
    },
  };
}

function tip({ n, cells }: HeatmapModel, pointer: Pointer) {
  const cell = pointer.data.id ? cells.get(pointer.data.id) : undefined;
  if (!cell) return undefined;
  return (
    <ShareTip title={cell.label} share={{ count: cell.count, n, share: fraction(cell.count, n) }} />
  );
}

export function Heatmap<Row>({ data, ...options }: HeatmapOptions<Row> & { data: Sample<Row> }) {
  const [host, width] = useWidth();
  const drawn = model(data, options);
  useEChart(host, width ? draw(drawn, width) : undefined, {
    tip: (pointer) => tip(drawn, pointer),
  });
  return (
    <Card title={options.title} subtitle={`of ${count(drawn.n)}`} wide>
      <Legend>
        <span>
          <span class={legendKey("fill")} style={{ background: "var(--color-ground)" }} />
          Nobody
        </span>
      </Legend>
      <div class="overflow-x-auto">
        <div ref={host} class={PLOT} />
      </div>
    </Card>
  );
}
