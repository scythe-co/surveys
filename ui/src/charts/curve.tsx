import { cumsum, sum } from "d3-array";
import { countEach, type Entry, fraction, type Sample, type Values } from "@/ui/data/tally";
import { count, percent } from "@/ui/format";
import { axes, caption, css, MARGIN, PLOT, useEChart, useWidth } from "@/ui/shell/echart";
import { Card } from "@/ui/widgets/card";
import { EVERYONE, Legend, LegendItem } from "./legend";
import { Everyone } from "./tip";

const HEIGHT = 260;

interface CurveOptions<Row> {
  title: string;
  entries: readonly Entry[];
  values: Values<Row>;
}

interface Line {
  total: number;
  shares: number[];
}

interface CurveModel {
  group: Line;
  base: Line | undefined;
  length: number;
}

const line = (counts: readonly number[]): Line => {
  const total = sum(counts);
  return {
    total,
    shares: [...cumsum(counts.toSorted((a, b) => b - a))].map((value) => fraction(value, total)),
  };
};

function model<Row>(
  { rows, baseline }: Sample<Row>,
  { entries, values }: CurveOptions<Row>,
): CurveModel {
  const counts = (among: readonly Row[]) => {
    const found = countEach(among, (row) => values(row).flatMap((value) => value ?? []));
    return entries.map((entry) => found.get(entry.value) ?? 0).filter((value) => value > 0);
  };
  const group = line(counts(rows));
  const base = baseline ? line(counts(baseline)) : undefined;
  return {
    group,
    base,
    length: Math.max(group.shares.length, base?.shares.length ?? 0),
  };
}

const series = (data: readonly number[], colour: string, dashed: boolean) => ({
  type: "line",
  showSymbol: false,
  smooth: false,
  data: data.map((share, i) => [i + 1, share]),
  lineStyle: { color: colour, width: 2, type: dashed ? "dashed" : "solid" },
  itemStyle: { color: colour },
});

function draw(drawn: CurveModel) {
  if (!drawn.length) return undefined;
  const lines = axes();
  return {
    height: HEIGHT,
    option: {
      grid: { ...MARGIN, left: MARGIN.left + 4 },
      xAxis: {
        type: "value",
        min: 1,
        max: drawn.length,
        minInterval: 1,
        axisLabel: { ...lines.label, formatter: (value: number) => `${value}` },
        axisLine: lines.line,
        splitLine: { show: false },
      },
      yAxis: {
        type: "value",
        min: 0,
        max: 1,
        splitNumber: 4,
        axisLabel: { ...lines.label, formatter: (value: number) => percent(value) },
        splitLine: lines.grid,
      },
      graphic: [caption("Top N →", { right: MARGIN.right, bottom: MARGIN.bottom + 6 })],
      series: [
        ...(drawn.base ? [series(drawn.base.shares, css("--color-subtle"), true)] : []),
        series(drawn.group.shares, css("--color-accent"), false),
      ],
    },
  };
}

function track(drawn: CurveModel, at: number[]) {
  const top = Math.round(at[0] ?? 0);
  const share = drawn.group.shares[top - 1];
  if (share === undefined) return undefined;
  const base = drawn.base?.shares[top - 1];
  return (
    <>
      <b>Top {top}</b>
      <br />
      {percent(share)} of picks
      <Everyone base={base} />
    </>
  );
}

export function Curve<Row>({ data, ...options }: CurveOptions<Row> & { data: Sample<Row> }) {
  const [host, width] = useWidth();
  const drawn = model(data, options);
  useEChart(host, width ? draw(drawn) : undefined, { track: (at) => track(drawn, at) });
  return (
    <Card title={options.title} subtitle={`% of ${count(drawn.group.total)} picks`}>
      {drawn.base ? (
        <Legend>
          <LegendItem mark="line" label="Group" />
          <LegendItem mark="baseline" label={EVERYONE} />
        </Legend>
      ) : null}
      <div ref={host} class={PLOT} />
    </Card>
  );
}
