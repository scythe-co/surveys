import { rollup, sum } from "d3-array";
import { countPairs, type Entry, fraction, type Pair, pairKey } from "@/ui/data/tally";
import { count } from "@/ui/format";
import { css, PLOT, type Pointer, text, textWidth, useEChart, useWidth } from "@/ui/shell/echart";
import { Card } from "@/ui/widgets/card";
import { ShareTip } from "./tip";

const MAX_ROWS = 16;
const MAX_COLUMNS = 12;

interface MatrixOptions<Row> {
  title: string;
  down: readonly Entry[];
  across: readonly Entry[];
  pairs: (row: Row) => readonly Pair[];
  within?: string;
}

interface MatrixData<Row> {
  rows: readonly Row[];
}

interface Cell {
  down: Entry;
  across: Entry;
  count: number;
  share: number;
}

const STRONG = 0.7;
const ROW = 28;
const HEAD = 40;
const COLUMN = 70;
const SWATCH = 30;

function leading(cells: Cell[], side: "down" | "across", limit: number): Entry[] {
  const totals = rollup(
    cells,
    (own) => sum(own, (cell) => cell.count),
    (cell) => cell[side],
  );
  return [...totals]
    .toSorted((a, b) => b[1] - a[1])
    .slice(0, limit)
    .map(([entry]) => entry);
}

interface MatrixModel {
  n: number;
  rows: Entry[];
  columns: Entry[];
  cells: Map<string, Cell>;
}

const heatCells = ({ rows, columns, cells }: MatrixModel, peak: number) =>
  rows.flatMap((r, y) =>
    columns.map((c, x) => {
      const key = pairKey(r.value, c.value);
      const cell = cells.get(key);
      const depth = cell?.count ? Math.sqrt(cell.count / peak) : 0;
      return {
        id: key,
        value: [x, y, depth],
        label: {
          formatter: cell?.count ? count(cell.count) : "",
          color: css(depth > STRONG ? "--color-surface" : "--color-ink-strong"),
        },
        emphasis: { disabled: !cell?.count },
      };
    }),
  );

const columnAxis = (columns: readonly Entry[], width: number) => ({
  type: "category",
  position: "top",
  data: columns.map((c) => c.label),
  axisLine: { show: false },
  axisTick: { show: false },
  axisLabel: {
    ...text(11),
    color: css("--color-muted"),
    textBorderWidth: 0,
    interval: 0,
    width,
    overflow: "break",
    lineHeight: 13,
  },
});

const swatches = (rows: readonly Entry[]) =>
  Object.fromEntries(
    rows.map((r, i) => [
      `s${i}`,
      {
        width: 10,
        height: 10,
        borderRadius: 3,
        backgroundColor: r.colour ?? "transparent",
        borderColor: css("--color-outline"),
        borderWidth: 1,
      },
    ]),
  );

const rowAxis = (rows: readonly Entry[], left: number) => ({
  type: "category",
  inverse: true,
  data: rows.map((r) => r.label),
  axisLine: { show: false },
  axisTick: { show: false },
  axisLabel: {
    ...text(12),
    textBorderWidth: 0,
    align: "left",
    margin: left - 4,
    formatter: (value: string, index: number) =>
      rows[index]?.colour ? `{s${index}|}  ${value}` : value,
    rich: swatches(rows),
  },
});

function measure<Row>(rows: readonly Row[], { down, across, pairs }: MatrixOptions<Row>): Cell[] {
  const group = countPairs(rows, pairs);
  return down.flatMap((d) =>
    across.flatMap((a): Cell[] => {
      const key = pairKey(d.value, a.value);
      const counted = group.get(key) ?? 0;
      if (!counted) return [];
      return [
        {
          down: d,
          across: a,
          count: counted,
          share: fraction(counted, rows.length),
        },
      ];
    }),
  );
}

function model<Row>(rows: readonly Row[], options: MatrixOptions<Row>): MatrixModel {
  const cells = measure(rows, options);
  return {
    n: rows.length,
    rows: leading(cells, "down", MAX_ROWS),
    columns: leading(cells, "across", MAX_COLUMNS),
    cells: new Map(cells.map((cell) => [pairKey(cell.down.value, cell.across.value), cell])),
  };
}

function draw(drawn: MatrixModel, width: number) {
  const { rows, columns, cells } = drawn;
  const shown = rows.flatMap((r) =>
    columns.flatMap((c) => cells.get(pairKey(r.value, c.value)) ?? []),
  );
  const peak = Math.max(...shown.map((cell) => cell.count), 1);
  const left = SWATCH + Math.max(0, ...rows.map((r) => textWidth(r.label, 12)));
  return {
    height: HEAD + ROW * rows.length,
    minWidth: left + COLUMN * columns.length,
    option: {
      grid: { left, right: 0, top: HEAD, bottom: 0 },
      visualMap: {
        show: false,
        min: 0,
        max: 1,
        dimension: 2,
        inRange: { color: [css("--color-surface-soft"), css("--color-accent")] },
      },
      xAxis: columnAxis(
        columns,
        Math.max(COLUMN, (width - left) / Math.max(columns.length, 1)) - 4,
      ),
      yAxis: rowAxis(rows, left),
      series: [
        {
          type: "heatmap",
          cursor: "default",
          label: { show: true, fontFamily: css("--font-sans"), fontSize: 12 },
          itemStyle: { borderColor: css("--color-surface"), borderWidth: 2, borderRadius: 3 },
          emphasis: { itemStyle: { borderColor: css("--color-ink-strong"), borderWidth: 2 } },
          data: heatCells(drawn, peak),
        },
      ],
    },
  };
}

function tip(drawn: MatrixModel, pointer: Pointer) {
  const cell = pointer.data.id ? drawn.cells.get(pointer.data.id) : undefined;
  if (!cell?.count) return undefined;
  return (
    <ShareTip
      title={`${cell.down.label} × ${cell.across.label}`}
      share={{ count: cell.count, n: drawn.n, share: cell.share }}
    />
  );
}

export function Matrix<Row>({ data, ...options }: MatrixOptions<Row> & { data: MatrixData<Row> }) {
  const [host, width] = useWidth();
  const drawn = model(data.rows, options);
  useEChart(host, width ? draw(drawn, width) : undefined, {
    tip: (pointer) => tip(drawn, pointer),
  });
  const { title, within } = options;
  return (
    <Card
      title={title}
      subtitle={within ? `of ${within} (${count(drawn.n)})` : `of ${count(drawn.n)}`}
      wide
    >
      <div class="overflow-x-auto">
        <div ref={host} class={PLOT} />
      </div>
    </Card>
  );
}
