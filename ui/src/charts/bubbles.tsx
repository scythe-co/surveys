import { group as groupBy, sum } from "d3-array";
import { packEnclose, packSiblings } from "d3-hierarchy";
import { type Entry, type Sample, type Tally, tally, type Values } from "@/ui/data/tally";
import { count, percent } from "@/ui/format";
import { css, PLOT, type Pointer, pixels, useEChart, useWidth } from "@/ui/shell/echart";
import { Card } from "@/ui/widgets/card";
import { OrEmpty } from "@/ui/widgets/layout";
import { ShareTip } from "./tip";

const HEIGHT = 440;

interface BubblesOptions<Row, E extends Entry> {
  title: string;
  entries: readonly E[];
  values: Values<Row>;
  groups: readonly Entry[];
  groupOf: (entry: E) => string | undefined;
  within?: string;
  onSelect?: (value: string) => void;
}

interface BubblesData<Row> extends Sample<Row> {
  selected?: ReadonlySet<string>;
}

interface Circle {
  tally: Tally;
  x: number;
  y: number;
  r: number;
}

interface Cluster {
  group: Entry;
  circles: Circle[];
  bounds: { x: number; y: number; r: number };
}

interface Sized {
  cluster: Cluster;
  size: number;
}

interface Placed extends Sized {
  left: number;
  top: number;
  caption: number;
}

interface BubblesModel {
  n: number;
  clusters: Cluster[];
  tallies: ReadonlyMap<string, Tally>;
  selected: ReadonlySet<string>;
  compared: boolean;
}

const LETTER = 6;
const LINE = 12;
const GAP = 1.5;
const ROOMY = 26;
const SPACE = 28;
const CAPTION = 24;

const wrap = (text: string, radius: number): string[] => {
  const words = text.split(/ (?!\/)/);
  const widest = Math.max(...words.map((word) => word.length)) * LETTER;
  return Math.hypot(widest, words.length * LINE) <= 2 * radius ? words : [];
};

const tint = (colour: string, alpha: number): string =>
  /^#[0-9a-f]{6}$/i.test(colour)
    ? `${colour}${Math.round(alpha * 255)
        .toString(16)
        .padStart(2, "0")}`
    : colour;

const shelves = (sized: readonly Sized[], width: number): Sized[][] =>
  sized.reduce<{ rows: Sized[][]; used: number }>(
    ({ rows, used }, item) => {
      const last = rows.at(-1);
      return last && used + SPACE + item.size <= width
        ? { rows: [...rows.slice(0, -1), [...last, item]], used: used + SPACE + item.size }
        : { rows: [...rows, [item]], used: item.size };
    },
    { rows: [], used: 0 },
  ).rows;

const shelve = (clusters: readonly Cluster[], width: number, scale: number) => {
  const rows = shelves(
    clusters.map((cluster) => ({ cluster, size: 2 * cluster.bounds.r * scale })),
    width,
  );
  const tallest = rows.map((row) => Math.max(...row.map((item) => item.size)));
  const heights = tallest.map((size) => size + CAPTION + SPACE);
  const placed = rows.flatMap((row, i) => {
    const top = sum(heights.slice(0, i));
    const gap = (width - sum(row, (item) => item.size)) / (row.length + 1);
    return row.map(({ cluster, size }, j): Placed => {
      const offset = top + ((tallest[i] ?? size) - size) / 2;
      return {
        cluster,
        size,
        left: gap * (j + 1) + sum(row.slice(0, j), (item) => item.size),
        top: offset,
        caption: offset + size + CAPTION / 2,
      };
    });
  });
  return { placed, height: Math.max(sum(heights) - SPACE, 0) };
};

const realmCaption = ({ cluster, left, size, caption }: Placed) => ({
  type: "text",
  x: left + size / 2,
  y: caption,
  style: {
    text: cluster.group.label.toUpperCase(),
    fill: css("--color-muted"),
    font: `700 10px ${css("--font-sans")}`,
    align: "center",
    verticalAlign: "middle",
  },
});

const bubbleText = () => {
  const font = css("--font-sans");
  return {
    n: { color: css("--color-ink-label"), fontFamily: font, fontSize: 11, lineHeight: LINE },
    p: { color: css("--color-subtle"), fontFamily: font, fontSize: 10, lineHeight: LINE },
  };
};

const bubbleDatum = (
  { cluster: c, left, top }: Placed,
  { tally: t, x, y, r }: Circle,
  scale: number,
  on: boolean,
) => {
  const radius = (r - GAP / 2) * scale;
  const colour = c.group.colour ?? css("--color-accent");
  const words = wrap(t.entry.label, radius).map((word) => `{n|${word}}`);
  const text = words.length && radius > ROOMY ? [...words, `{p|${percent(t.share)}}`] : words;
  return {
    id: t.entry.value,
    value: [
      left + (x - c.bounds.x + c.bounds.r) * scale,
      top + (y - c.bounds.y + c.bounds.r) * scale,
    ],
    symbolSize: 2 * radius,
    itemStyle: {
      color: tint(colour, 0.3),
      borderColor: on ? css("--color-ink-strong") : colour,
      borderWidth: on ? 2 : 1,
    },
    emphasis: { itemStyle: { color: tint(colour, 0.5) } },
    label: {
      show: text.length > 0,
      position: "inside",
      formatter: text.join("\n"),
      rich: bubbleText(),
    },
  };
};

function packed<Row, E extends Entry>(
  tallies: readonly Tally[],
  { entries, groups, groupOf }: BubblesOptions<Row, E>,
): Cluster[] {
  const groupOfValue = new Map(entries.map((entry) => [entry.value, groupOf(entry)]));
  return [
    ...groupBy(
      tallies.filter((t) => t.count && groupOfValue.has(t.entry.value)),
      (t) => groupOfValue.get(t.entry.value) ?? "",
    ),
  ]
    .flatMap(([name, own]): Cluster[] => {
      const group = groups.find((g) => g.value === name);
      if (!group) return [];
      const circles = packSiblings(
        own
          .toSorted((a, b) => b.count - a.count)
          .map((t) => ({ tally: t, r: Math.sqrt(t.count) + GAP / 2, x: 0, y: 0 })),
      );
      return [{ group, circles, bounds: packEnclose(circles) }];
    })
    .toSorted((a, b) => b.bounds.r - a.bounds.r);
}

function model<Row, E extends Entry>(
  { rows, baseline, selected = new Set() }: BubblesData<Row>,
  options: BubblesOptions<Row, E>,
): BubblesModel {
  const result = tally(options.entries, options.values, rows, baseline);
  return {
    n: result.n,
    clusters: packed(result.tallies, options),
    tallies: result.byValue,
    selected,
    compared: baseline !== undefined,
  };
}

function draw({ clusters, selected }: BubblesModel, width: number, clickable: boolean) {
  if (!clusters.length) return undefined;
  const scale = Math.min(HEIGHT, width) / (2 * Math.max(...clusters.map((c) => c.bounds.r), 1));
  const { placed, height: tall } = shelve(clusters, width, scale);
  return {
    height: tall,
    option: {
      ...pixels(width, tall),
      graphic: placed.map((place) => realmCaption(place)),
      series: [
        {
          type: "scatter",
          clip: false,
          cursor: clickable ? "pointer" : "default",
          emphasis: { scale: false, focus: "none" },
          data: placed.flatMap((place) =>
            place.cluster.circles.map((circle) =>
              bubbleDatum(place, circle, scale, selected.has(circle.tally.entry.value)),
            ),
          ),
        },
      ],
    },
  };
}

const found = (drawn: BubblesModel, pointer: Pointer) =>
  pointer.data.id ? drawn.tallies.get(pointer.data.id) : undefined;

function tip(drawn: BubblesModel, pointer: Pointer) {
  const t = found(drawn, pointer);
  if (!t) return undefined;
  return (
    <ShareTip
      title={t.entry.label}
      share={{
        count: t.count,
        n: drawn.n,
        share: t.share,
        base: drawn.compared ? t.baseShare : undefined,
      }}
    />
  );
}

export function Bubbles<Row, E extends Entry>({
  data,
  ...options
}: BubblesOptions<Row, E> & { data: BubblesData<Row> }) {
  const [host, width] = useWidth();
  const drawn = model(data, options);
  const { title, within, onSelect } = options;
  useEChart(host, width ? draw(drawn, width, onSelect !== undefined) : undefined, {
    tip: (pointer) => tip(drawn, pointer),
    click: (pointer) => {
      const t = found(drawn, pointer);
      if (t) onSelect?.(t.entry.value);
    },
  });
  return (
    <Card
      title={title}
      subtitle={within ? `% of ${within} (${count(drawn.n)})` : `% of ${count(drawn.n)}`}
      wide
    >
      <OrEmpty has={drawn.clusters.length > 0}>
        <div ref={host} class={PLOT} />
      </OrEmpty>
    </Card>
  );
}
