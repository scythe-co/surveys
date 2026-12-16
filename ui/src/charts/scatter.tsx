import { scaleSqrt } from "d3-scale";
import { type Entry, type Sample, type Tally, tally, type Values } from "@/ui/data/tally";
import { percent } from "@/ui/format";
import {
  caption,
  css,
  MARGIN,
  PLOT,
  type Pointer,
  text,
  useEChart,
  useWidth,
} from "@/ui/shell/echart";
import { Card } from "@/ui/widgets/card";
import { labelAt, placeLabels } from "./labels";
import { ShareLine } from "./tip";

const MINIMUM = 20;
const HEIGHT = 440;

interface ScatterAxis<Row> {
  label: string;
  values: Values<Row>;
  among?: (row: Row) => boolean;
}

interface ScatterOptions<Row> {
  title: string;
  entries: readonly Entry[];
  x: ScatterAxis<Row>;
  y: ScatterAxis<Row>;
  onSelect?: (value: string) => void;
}

interface ScatterData<Row> extends Sample<Row> {
  selected?: ReadonlySet<string>;
  excluded?: ReadonlySet<string>;
}

type Part = Pick<Tally, "count" | "share" | "baseCount" | "baseShare">;

interface Point {
  entry: Entry;
  x: Part;
  y: Part;
}

interface Axis {
  n: number;
  byValue: ReadonlyMap<string, Tally>;
}

const RADIUS = 6;
const TOP = 18;
const ABSENT: Part = { count: 0, share: 0, baseCount: 0, baseShare: 0 };

interface ScatterModel {
  points: Point[];
  selected: ReadonlySet<string>;
  compared: boolean;
  x: Axis;
  y: Axis;
}

const root = (part: Part) => Math.sqrt(part.share);

const valueAxis = (ticks: number[], max: number) => ({
  type: "value",
  min: 0,
  max: Math.sqrt(max),
  axisLine: { show: false },
  axisTick: { show: false, customValues: ticks.map(Math.sqrt) },
  axisLabel: {
    customValues: ticks.map(Math.sqrt),
    formatter: (value: number) => percent(value * value),
    color: css("--color-ink-secondary"),
    fontFamily: css("--font-sans"),
    fontSize: 11,
  },
  splitLine: { lineStyle: { color: css("--color-pill-border") } },
});

const trailSeries = () => ({
  id: "trail",
  type: "line",
  data: [],
  silent: true,
  z: 1,
  animation: false,
  lineStyle: { color: css("--color-ink-secondary"), width: 1 },
  itemStyle: { color: css("--color-surface"), borderColor: css("--color-ink-secondary") },
});

const dotDatum = (p: Point, on: boolean, spot: object) => ({
  id: p.entry.value,
  value: [root(p.x), root(p.y)],
  itemStyle: {
    color: p.entry.colour ?? css("--color-accent"),
    borderColor: css(on ? "--color-ink-strong" : "--color-outline"),
    borderWidth: on ? 2 : 1,
  },
  label: {
    formatter: p.entry.label,
    fontWeight: on ? 600 : 400,
    color: css(on ? "--color-ink-strong" : "--color-ink-label"),
    ...spot,
  },
});

function TipLine({
  name,
  part,
  n,
  compared,
}: {
  name: string;
  part: Part;
  n: number;
  compared: boolean;
}) {
  return (
    <>
      <br />
      {name}:{" "}
      <ShareLine
        share={{
          count: part.count,
          n,
          share: part.share,
          base: compared ? part.baseShare : undefined,
        }}
      />
    </>
  );
}

function measure<Row>(
  entries: readonly Entry[],
  axis: ScatterAxis<Row>,
  rows: readonly Row[],
  baseline: readonly Row[],
): Axis {
  const among = axis.among ?? (() => true);
  const result = tally(entries, axis.values, rows.filter(among), baseline.filter(among));
  return { n: result.n, byValue: result.byValue };
}

function model<Row>(
  { rows, baseline, selected = new Set(), excluded = new Set() }: ScatterData<Row>,
  { entries, x: across, y: up }: ScatterOptions<Row>,
): ScatterModel {
  const x = measure(entries, across, rows, baseline ?? rows);
  const y = measure(entries, up, rows, baseline ?? rows);
  const onX = entries.filter((entry) => x.byValue.has(entry.value));
  const onlyOnY = entries.filter(
    (entry) => y.byValue.has(entry.value) && !x.byValue.has(entry.value),
  );
  const points = [...onX, ...onlyOnY]
    .map((entry) => ({
      entry,
      x: x.byValue.get(entry.value) ?? ABSENT,
      y: y.byValue.get(entry.value) ?? ABSENT,
    }))
    .filter((p) => !excluded.has(p.entry.value) && p.x.baseCount + p.y.baseCount >= MINIMUM);
  return { points, selected, compared: baseline !== undefined, x, y };
}

function draw<Row>(
  drawn: ScatterModel,
  width: number,
  { x: across, y: up, onSelect }: ScatterOptions<Row>,
) {
  const { points, selected, compared } = drawn;
  const highest = (side: "x" | "y") =>
    Math.max(...points.map((p) => Math.max(p[side].share, compared ? p[side].baseShare : 0)), 0.01);
  const box = {
    left: MARGIN.left + RADIUS,
    right: width - MARGIN.right - RADIUS,
    top: TOP + RADIUS,
    bottom: HEIGHT - MARGIN.bottom - RADIUS,
  };
  const x = scaleSqrt()
    .domain([0, highest("x")])
    .range([box.left, box.right]);
  const y = scaleSqrt()
    .domain([0, highest("y")])
    .nice(3)
    .range([box.bottom, box.top]);
  const [, xMax = 0] = x.domain();
  const [, yMax = 0] = y.domain();
  const at = (p: Point) => ({ x: x(p.x.share), y: y(p.y.share), r: RADIUS });
  const reach = (p: Point) =>
    x(p.x.share) / width + 1 - y(p.y.share) / HEIGHT + (selected.has(p.entry.value) ? 2 : 0);
  const ordered = points.toSorted((a, b) => reach(b) - reach(a));
  const placed = placeLabels(
    ordered.map(at),
    ordered.map((p) => ({
      dot: at(p),
      text: p.entry.label,
      always: selected.has(p.entry.value),
    })),
    { left: MARGIN.left, right: width, top: 0, bottom: HEIGHT - MARGIN.bottom + 4 },
  );
  const spots = new Map(ordered.map((p, i) => [p.entry.value, placed[i]]));
  return {
    height: HEIGHT,
    option: {
      grid: {
        left: box.left,
        right: width - box.right,
        top: box.top,
        bottom: HEIGHT - box.bottom,
      },
      xAxis: {
        ...valueAxis(x.ticks(Math.max(2, Math.floor(width / 110))), xMax),
        splitLine: { show: false },
      },
      yAxis: valueAxis(y.ticks(3), yMax),
      graphic: [
        caption(`↑ ${up.label}`, { left: MARGIN.left + 6, top: 4 }),
        caption(`${across.label} →`, { right: MARGIN.right, bottom: MARGIN.bottom + 6 }),
      ],
      series: [
        trailSeries(),
        {
          id: "dots",
          type: "scatter",
          z: 2,
          clip: false,
          cursor: onSelect ? "pointer" : "default",
          symbolSize: 2 * RADIUS,
          emphasis: {
            scale: false,
            itemStyle: { borderColor: css("--color-ink-strong"), borderWidth: 2 },
          },
          label: { show: false, ...text(11), textBorderWidth: 0 },
          data: ordered
            .toReversed()
            .map((p) =>
              dotDatum(p, selected.has(p.entry.value), labelAt(at(p), spots.get(p.entry.value))),
            ),
        },
      ],
    },
  };
}

const pointAt = (drawn: ScatterModel, pointer: Pointer) =>
  pointer.data.id ? drawn.points.find((p) => p.entry.value === pointer.data.id) : undefined;

function tip(drawn: ScatterModel, pointer: Pointer, across: string, up: string) {
  const found = pointAt(drawn, pointer);
  if (!found) return undefined;
  return (
    <>
      <b>{found.entry.label}</b>
      <TipLine name={across} part={found.x} n={drawn.x.n} compared={drawn.compared} />
      <TipLine name={up} part={found.y} n={drawn.y.n} compared={drawn.compared} />
    </>
  );
}

function trail(drawn: ScatterModel, key: string | undefined) {
  const found = drawn.points.find((p) => p.entry.value === key);
  return {
    series: [
      {
        id: "trail",
        data: found
          ? [
              {
                value: [Math.sqrt(found.x.baseShare), Math.sqrt(found.y.baseShare)],
                symbolSize: 6,
              },
              { value: [root(found.x), root(found.y)], symbolSize: 0 },
            ]
          : [],
      },
    ],
  };
}

export function Scatter<Row>({
  data,
  ...options
}: ScatterOptions<Row> & { data: ScatterData<Row> }) {
  const [host, width] = useWidth();
  const drawn = model(data, options);
  const { title, x, y, onSelect } = options;
  useEChart(host, width ? draw(drawn, width, options) : undefined, {
    tip: (pointer) => tip(drawn, pointer, x.label, y.label),
    hover: {
      key: (pointer) => (drawn.compared ? pointAt(drawn, pointer)?.entry.value : undefined),
      patch: (key) => trail(drawn, key),
    },
    click: (pointer) => {
      if (pointer.data.id) onSelect?.(pointer.data.id);
    },
  });
  return (
    <Card title={title} wide>
      <div ref={host} class={PLOT} />
    </Card>
  );
}
