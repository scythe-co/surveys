import { flatRollup } from "d3-array";
import { combinations, countEach, type Entry, fraction, type Values } from "@/ui/data/tally";
import { count } from "@/ui/format";
import { css, PLOT, type Pointer, text, useEChart, useWidth } from "@/ui/shell/echart";
import { Card } from "@/ui/widgets/card";
import { OrEmpty } from "@/ui/widgets/layout";
import { ShareTip } from "./tip";

const LINKS = 40;
const MINIMUM = 3;
const HEIGHT = 460;

interface NetworkOptions<Row> {
  title: string;
  entries: readonly Entry[];
  values: Values<Row>;
  within?: string;
  onSelect?: (value: string) => void;
}

interface NetworkData<Row> {
  rows: readonly Row[];
  selected?: ReadonlySet<string>;
}

interface Node {
  entry: Entry;
  count: number;
}

interface Link {
  a: string;
  b: string;
  count: number;
}

interface NetworkModel {
  n: number;
  nodes: Map<string, Node>;
  links: Link[];
  selected: ReadonlySet<string>;
}

function present<Row>(row: Row, known: ReadonlyMap<string, Entry>, values: Values<Row>) {
  return values(row).flatMap((value) => (value && known.has(value) ? [value] : []));
}

function model<Row>(
  { rows, selected = new Set() }: NetworkData<Row>,
  { entries, values }: NetworkOptions<Row>,
): NetworkModel {
  const known = new Map(entries.map((entry) => [entry.value, entry]));
  const own = (row: Row) => present(row, known, values);
  const singles = countEach(rows, own);
  const pairs = rows.flatMap((row) => combinations(own(row)));
  const links = flatRollup(
    pairs,
    (same) => same.length,
    ([a]) => a,
    ([, b]) => b,
  )
    .filter(([, , counted]) => counted >= MINIMUM)
    .toSorted((x, y) => y[2] - x[2])
    .slice(0, LINKS)
    .map(([a, b, counted]): Link => ({ a, b, count: counted }));
  const used = new Set(links.flatMap((link) => [link.a, link.b]));
  const nodes = new Map(
    [...used].flatMap((value) => {
      const entry = known.get(value);
      return entry ? [[value, { entry, count: singles.get(value) ?? 0 }] as const] : [];
    }),
  );
  return { n: rows.length, nodes, links, selected };
}

function draw(drawn: NetworkModel, clickable: boolean) {
  if (!drawn.links.length) return undefined;
  const top = Math.max(...[...drawn.nodes.values()].map((node) => node.count), 1);
  const strongest = Math.max(...drawn.links.map((link) => link.count), 1);
  return {
    height: HEIGHT,
    option: {
      series: [
        {
          type: "graph",
          layout: "force",
          roam: false,
          draggable: true,
          cursor: clickable ? "pointer" : "default",
          force: { repulsion: 220, edgeLength: [40, 140], gravity: 0.08, friction: 0.2 },
          label: { show: true, position: "right", distance: 3, ...text(11) },
          emphasis: {
            focus: "adjacency",
            scale: false,
            lineStyle: { opacity: 0.9 },
          },
          data: [...drawn.nodes.values()].map(({ entry, count: counted }) => {
            const on = drawn.selected.has(entry.value);
            return {
              id: entry.value,
              name: entry.label,
              symbolSize: 8 + 26 * Math.sqrt(counted / top),
              itemStyle: {
                color: entry.colour ?? css("--color-accent"),
                borderColor: css(on ? "--color-ink-strong" : "--color-surface"),
                borderWidth: on ? 2 : 1.5,
              },
              label: { fontWeight: on ? 600 : 400 },
            };
          }),
          links: drawn.links.map((link) => ({
            source: link.a,
            target: link.b,
            lineStyle: {
              color: css("--color-axis"),
              width: 1 + 5 * (link.count / strongest),
              opacity: 0.5,
              curveness: 0.1,
            },
          })),
        },
      ],
    },
  };
}

function tip(drawn: NetworkModel, pointer: Pointer) {
  const { id, source, target } = pointer.data;
  const node = id ? drawn.nodes.get(id) : undefined;
  if (node)
    return (
      <ShareTip
        title={node.entry.label}
        share={{ count: node.count, n: drawn.n, share: fraction(node.count, drawn.n) }}
      />
    );
  const link =
    pointer.dataType === "edge"
      ? drawn.links.find((found) => found.a === source && found.b === target)
      : undefined;
  if (!link) return undefined;
  const names = [link.a, link.b].map((value) => drawn.nodes.get(value)?.entry.label ?? value);
  return (
    <>
      <b>{names.join(" + ")}</b>
      <br />
      {count(link.count)} together
    </>
  );
}

export function Network<Row>({
  data,
  ...options
}: NetworkOptions<Row> & { data: NetworkData<Row> }) {
  const [host, width] = useWidth();
  const drawn = model(data, options);
  const { title, within, onSelect } = options;
  useEChart(host, width ? draw(drawn, onSelect !== undefined) : undefined, {
    tip: (pointer) => tip(drawn, pointer),
    click: (pointer) => {
      const id = pointer.data.id;
      if (id && drawn.nodes.has(id)) onSelect?.(id);
    },
  });
  return (
    <Card title={title} subtitle={within ? `${within} (${count(drawn.n)})` : count(drawn.n)} wide>
      <OrEmpty has={drawn.links.length > 0}>
        <div ref={host} class={PLOT} />
      </OrEmpty>
    </Card>
  );
}
