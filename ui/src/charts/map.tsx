import { extent } from "d3-array";
import { scaleLinear, scalePow } from "d3-scale";
import {
  type Entry,
  fraction,
  type Link,
  type Sample,
  type Tally,
  tally,
  type Values,
} from "@/ui/data/tally";
import { lift } from "@/ui/format";
import {
  css,
  PLOT,
  type Pointer,
  pixels,
  text,
  useEChart,
  useKeyed,
  useWidth,
} from "@/ui/shell/echart";
import { Card } from "@/ui/widgets/card";
import { labelAt, placeLabels } from "./labels";
import { Legend, LegendItem, legendKey } from "./legend";
import { ShareTip } from "./tip";

const HEIGHT = 520;

interface PlacedEntry extends Entry {
  x?: number;
  y?: number;
}

interface MapOptions<Row> {
  title: string;
  entries: readonly PlacedEntry[];
  values: Values<Row>;
  pairs: readonly Link[];
  onSelect?: (value: string) => void;
}

interface MapData<Row> extends Sample<Row> {
  focus?: ReadonlySet<string>;
  excluded?: ReadonlySet<string>;
}

interface Place {
  entry: Entry;
  home: [number, number];
  size: number;
}

interface Dot {
  value: string;
  x: number;
  y: number;
  r: number;
  home: [number, number];
}

interface Mark {
  entry: Entry;
  x: number;
  y: number;
  r: number;
  tally: Tally | undefined;
  on: boolean;
  faded: boolean;
}

const ROUNDS = 400;
const PULL = 0.03;
const PUSH = 0.35;
const FLATTEN = 0.6;
const PADDING = 12;
const EDGE = 40;
const SMALLEST = 3;

const largest = (width: number) => Math.min(28, Math.max(14, width / 36));

function spread(places: Place[], width: number, height: number): Map<string, Dot> {
  const peak = Math.max(...places.map((p) => p.size), Number.EPSILON);
  const axis = (i: 0 | 1, range: [number, number]) => {
    const warp = scalePow().exponent(0.6).domain([-1, 0, 1]).range([-1, 0, 1]);
    const [low = 0, high = 1] = extent(places, (p) => warp(p.home[i]));
    const fit = scaleLinear().domain([low, high]).range(range);
    return (p: Place) => fit(warp(p.home[i]));
  };
  const x = axis(0, [EDGE, width - EDGE]);
  const y = axis(1, [height - EDGE, EDGE]);
  const dots = places.map((p): Dot => {
    const home: [number, number] = [x(p), y(p)];
    const r = largest(width) * Math.sqrt(p.size / peak);
    return { value: p.entry.value, x: home[0], y: home[1], home, r };
  });
  const settled = Array.from({ length: ROUNDS }).reduce<readonly Dot[]>(
    (current) => clamp(push(current.map(pull)), width, height),
    dots,
  );
  return new Map(settled.map((dot) => [dot.value, dot]));
}

const pull = (dot: Dot): Dot => ({
  ...dot,
  x: dot.x + (dot.home[0] - dot.x) * PULL,
  y: dot.y + (dot.home[1] - dot.y) * PULL,
});

function nudge(dots: readonly Dot[], i: number, j: number): readonly Dot[] {
  const a = dots[i];
  const b = dots[j];
  if (!a || !b) return dots;
  const dx = (a.x - b.x) * FLATTEN || 0.1;
  const dy = a.y - b.y || 0.1;
  const reach = a.r + b.r + PADDING;
  if (Math.abs(dx) >= reach || Math.abs(dy) >= reach) return dots;
  const distance = Math.hypot(dx, dy);
  const overlap = reach - distance;
  if (overlap <= 0) return dots;
  const step = (PUSH * overlap) / distance;
  return dots
    .with(i, { ...a, x: a.x + (dx * step) / FLATTEN, y: a.y + dy * step })
    .with(j, { ...b, x: b.x - (dx * step) / FLATTEN, y: b.y - dy * step });
}

const push = (dots: readonly Dot[]): readonly Dot[] =>
  dots.reduce<readonly Dot[]>(
    (outer, _, i) =>
      outer.slice(0, i).reduce<readonly Dot[]>((inner, __, j) => nudge(inner, i, j), outer),
    dots,
  );

const clamp = (dots: readonly Dot[], width: number, height: number): readonly Dot[] =>
  dots.map((dot) => ({
    ...dot,
    x: Math.min(Math.max(dot.x, EDGE), width - EDGE),
    y: Math.min(Math.max(dot.y, dot.r + PADDING), height - dot.r - PADDING),
  }));

interface Layout {
  width: number;
  places: Place[];
  dots: Map<string, Dot>;
}

interface Drawn {
  n: number;
  compared: boolean;
  marks: Mark[];
  byValue: Map<string, Mark>;
  shown: Link[];
}

const labelColour = (mark: Mark) => {
  if (mark.on) return "--color-ink-strong";
  return mark.faded ? "--color-control-hover" : "--color-ink-label";
};

const linkOpacity = (focused: boolean, pair: Link) => {
  if (focused) return 0.8;
  return pair.lift < 1 ? 0.25 : 0.35;
};

function arrange<Row>(
  { entries, values }: MapOptions<Row>,
  baseline: readonly Row[],
  width: number,
): Layout {
  const sizes = new Map(
    tally(entries, values, baseline).tallies.map((t) => [t.entry.value, t.share]),
  );
  const places = entries.flatMap(({ x, y, ...entry }): Place[] =>
    x === undefined || y === undefined
      ? []
      : [{ entry, home: [x, y], size: sizes.get(entry.value) ?? 0 }],
  );
  return { width, places, dots: spread(places, width, HEIGHT) };
}

function marked<Row>(
  { entries, values, pairs }: MapOptions<Row>,
  layout: Layout,
  width: number,
  { rows, baseline, focus = new Set(), excluded = new Set() }: MapData<Row>,
): Drawn {
  const places = layout.places.filter((p) => !excluded.has(p.entry.value));
  const { dots } = layout;
  const { n, byValue: found } = tally(entries, values, rows, baseline);
  const peak = Math.max(...places.map((p) => found.get(p.entry.value)?.share ?? 0), Number.EPSILON);
  const focused = new Set(places.flatMap((p) => (focus.has(p.entry.value) ? [p.entry.value] : [])));
  const shown = pairs.filter(
    ({ a, b, lift: ratio }) =>
      dots.has(a) &&
      dots.has(b) &&
      !excluded.has(a) &&
      !excluded.has(b) &&
      (focused.size ? focused.has(a) || focused.has(b) : ratio > 1),
  );
  const near = new Set(shown.flatMap((pair) => [pair.a, pair.b]));
  const marks = places
    .map((p): Mark => {
      const counted = found.get(p.entry.value);
      const dot = dots.get(p.entry.value) ?? { x: 0, y: 0 };
      const on = focused.has(p.entry.value);
      return {
        entry: p.entry,
        x: dot.x,
        y: dot.y,
        r: Math.max(largest(width) * Math.sqrt(fraction(counted?.count ?? 0, n) / peak), SMALLEST),
        tally: counted,
        on,
        faded: focused.size > 0 && !on && !near.has(p.entry.value),
      };
    })
    .toSorted(
      (a, b) => Number(a.on) - Number(b.on) || Number(b.faded) - Number(a.faded) || a.r - b.r,
    );
  return {
    n,
    compared: baseline !== undefined,
    marks,
    byValue: new Map(marks.map((m) => [m.entry.value, m])),
    shown,
  };
}

function draw(drawn: Drawn, width: number, clickable: boolean) {
  const { shown, marks } = drawn;
  const order = marks.toReversed();
  const placed = placeLabels(
    marks,
    order.map((m) => ({ dot: m, text: m.entry.label, always: m.on })),
    { left: 0, right: width, top: 0, bottom: HEIGHT },
  );
  const spots = new Map(order.map((m, i) => [m.entry.value, placed[i]]));
  const focused = marks.some((m) => m.on);
  return {
    height: HEIGHT,
    option: {
      ...pixels(width, HEIGHT),
      series: [
        {
          type: "graph",
          coordinateSystem: "cartesian2d",
          layout: "none",
          cursor: clickable ? "pointer" : "default",
          label: { show: true, position: "right", distance: 3, ...text(11) },
          emphasis: {
            scale: false,
            itemStyle: { borderColor: css("--color-ink-strong"), borderWidth: 2, opacity: 1 },
            lineStyle: { opacity: 0.8 },
          },
          data: marks.map((m) => ({
            id: m.entry.value,
            name: m.entry.value,
            value: [m.x, m.y],
            symbolSize: 2 * m.r,
            itemStyle: {
              color: m.entry.colour ?? css("--color-accent"),
              borderColor: css(m.on ? "--color-ink-strong" : "--color-surface"),
              borderWidth: m.on ? 2 : 1.5,
              opacity: m.faded ? 0.25 : 1,
            },
            label: {
              formatter: m.entry.label,
              fontWeight: m.on ? 600 : 400,
              color: css(labelColour(m)),
              ...labelAt(m, spots.get(m.entry.value)),
            },
          })),
          links: shown.map((pair) => ({
            source: pair.a,
            target: pair.b,
            value: pair.lift,
            lineStyle: {
              color: css(pair.lift < 1 ? "--color-red-border" : "--color-blue-border"),
              type: pair.lift < 1 ? [6, 4] : "solid",
              width: 1 + 2 * Math.min(Math.abs(Math.log2(pair.lift)), 2.5),
              opacity: linkOpacity(focused, pair),
            },
          })),
        },
      ],
    },
  };
}

function tip(drawn: Drawn, pointer: Pointer) {
  const { n, compared, byValue } = drawn;
  const { id, source, target, value } = pointer.data;
  if (pointer.dataType === "node" && id) {
    const mark = byValue.get(id);
    if (!mark) return undefined;
    return (
      <ShareTip
        title={mark.entry.label}
        share={{
          count: mark.tally?.count ?? 0,
          n,
          share: mark.tally?.share ?? 0,
          base: compared ? mark.tally?.baseShare : undefined,
        }}
      />
    );
  }
  if (pointer.dataType === "edge" && source && target)
    return (
      <>
        <b>
          {byValue.get(source)?.entry.label} + {byValue.get(target)?.entry.label}
        </b>
        <br />
        {lift(value ?? null)} as often as chance
      </>
    );
  return undefined;
}

export function MapChart<Row>({ data, ...options }: MapOptions<Row> & { data: MapData<Row> }) {
  const [host, width] = useWidth();
  const layout = useKeyed(width, () =>
    width ? arrange(options, data.baseline ?? data.rows, width) : undefined,
  );
  const drawn = layout ? marked(options, layout, width, data) : undefined;
  const { title, onSelect } = options;
  useEChart(host, drawn ? draw(drawn, width, onSelect !== undefined) : undefined, {
    tip: (pointer) => (drawn ? tip(drawn, pointer) : undefined),
    click: (pointer) => {
      if (pointer.dataType === "node" && pointer.data.id) onSelect?.(pointer.data.id);
    },
  });
  return (
    <Card title={title} wide>
      <Legend>
        <LegendItem mark="more" label="> chance" />
        <span hidden={!(drawn?.marks.some((m) => m.on) ?? false)}>
          <span class={legendKey("less")} />
          &lt; chance
        </span>
      </Legend>
      <div ref={host} class={PLOT} />
    </Card>
  );
}
