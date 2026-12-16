import { sum } from "d3-array";
import {
  type Entry,
  emptyTally,
  fraction,
  type Sample,
  type Tally,
  tally,
  type Values,
} from "@/ui/data/tally";
import { count, percent } from "@/ui/format";
import {
  axes,
  css,
  MARGIN,
  PLOT,
  type Pointer,
  textWidth,
  useEChart,
  useWidth,
} from "@/ui/shell/echart";
import { Card } from "@/ui/widgets/card";
import { Legend, LegendItem } from "./legend";
import { ShareTip } from "./tip";

const HEIGHT = 200;
const NAMED = 13;
const THICK = 0.75;
const NEARLY_ALL = 0.8;

interface ColumnsOptions<Row> {
  title: string;
  entries: readonly Entry[];
  values: Values<Row>;
}

interface ColumnsModel {
  n: number;
  columns: Tally[];
  average: number;
  compared: boolean;
}

function model<Row>(
  { rows, baseline }: Sample<Row>,
  { entries, values }: ColumnsOptions<Row>,
): ColumnsModel {
  const { n, byValue } = tally(entries, values, rows, baseline);
  const columns = entries.map((entry) => byValue.get(entry.value) ?? emptyTally(entry));
  return {
    n,
    columns,
    average: fraction(
      sum(columns, (column) => column.share),
      columns.length,
    ),
    compared: baseline !== undefined,
  };
}

function draw({ n, columns, average, compared }: ColumnsModel, width: number) {
  if (!n) return undefined;
  const lines = axes();
  const band = (width - MARGIN.left - MARGIN.right) / columns.length;
  const named = band >= NAMED;
  const bottom = named
    ? Math.max(...columns.map((column) => textWidth(column.entry.label, 11))) + 12
    : MARGIN.bottom;
  return {
    height: HEIGHT + bottom,
    option: {
      grid: { ...MARGIN, bottom },
      xAxis: {
        type: "category",
        data: columns.map((column, i) => (named ? column.entry.label : `${i + 1}`)),
        axisTick: { show: false },
        axisLine: lines.line,
        axisLabel: named
          ? { ...lines.label, color: css("--color-ink-label"), interval: 0, rotate: 90 }
          : lines.label,
      },
      yAxis: {
        type: "value",
        min: 0,
        max: ({ max }: { max: number }) => (max > NEARLY_ALL ? 1 : null),
        splitNumber: 4,
        axisLabel: { ...lines.label, formatter: (value: number) => percent(value) },
        splitLine: lines.grid,
      },
      series: [
        {
          type: "bar",
          cursor: "default",
          barWidth: `${100 * THICK}%`,
          data: columns.map((column) => ({
            id: column.entry.value,
            value: column.share,
            itemStyle: {
              color: column.entry.colour ?? css("--color-accent"),
              borderColor: css("--color-outline"),
              borderWidth: 1,
            },
          })),
        },
        {
          type: "line",
          silent: true,
          showSymbol: false,
          data: columns.map(() => average),
          lineStyle: { color: css("--color-subtle"), width: 1.5, type: "dashed" },
        },
        {
          type: "scatter",
          silent: true,
          symbol: "rect",
          symbolSize: [band, 2],
          itemStyle: { color: css("--color-marker") },
          data: compared ? columns.map((column) => column.baseShare) : [],
        },
      ],
    },
  };
}

function tip({ n, columns, compared }: ColumnsModel, pointer: Pointer) {
  const index = columns.findIndex(({ entry }) => entry.value === pointer.data.id);
  const column = columns[index];
  if (!column) return undefined;
  return (
    <ShareTip
      title={`${index + 1}. ${column.entry.label}`}
      share={{
        count: column.count,
        n,
        share: column.share,
        base: compared ? column.baseShare : undefined,
      }}
    />
  );
}

export function Columns<Row>({ data, ...options }: ColumnsOptions<Row> & { data: Sample<Row> }) {
  const [host, width] = useWidth();
  const drawn = model(data, options);
  useEChart(host, width ? draw(drawn, width) : undefined, {
    tip: (pointer) => tip(drawn, pointer),
  });
  return (
    <Card title={options.title} subtitle={`% of ${count(drawn.n)}`} wide>
      <Legend>
        <LegendItem mark="baseline" label={`Average (${percent(drawn.average)})`} />
      </Legend>
      <div ref={host} class={PLOT} />
    </Card>
  );
}
