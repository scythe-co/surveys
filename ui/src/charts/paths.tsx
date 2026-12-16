import { flatRollup, rollup, sum } from "d3-array";
import { toggled } from "@/ui/data/sets";
import { at, type Entry, fraction, tally, type Values } from "@/ui/data/tally";
import { count, percent } from "@/ui/format";
import { css, PLOT, type Pointer, text, useEChart, useWidth } from "@/ui/shell/echart";
import { useRemembered } from "@/ui/shell/remember";
import { tw } from "@/ui/tw";
import { Button } from "@/ui/widgets/button";
import { Card } from "@/ui/widgets/card";
import { HStack } from "@/ui/widgets/stack";
import * as style from "@/ui/widgets/style";
import { ShareTip } from "./tip";

const LIMIT = 10;

interface PathsOptions<Row> {
  title: string;
  entries: readonly Entry[];
  values: Values<Row>;
  positions: number;
  onSelect?: (position: number, value: string) => void;
}

interface PathsData<Row> {
  rowsAt: (position: number) => readonly Row[];
  baseline?: readonly Row[] | undefined;
  picked?: readonly ReadonlySet<string>[];
  flows?: readonly Row[];
}

interface Common {
  id: string;
  position: number;
  n: number;
  label: string;
  count: number;
}

type PathNode =
  | (Common & { kind: "entry"; entry: Entry; baseShare: number })
  | (Common & { kind: "other" })
  | (Common & { kind: "none" });

interface Column {
  position: number;
  n: number;
  nodes: PathNode[];
  hidden: number;
  total: number;
  open: boolean;
  picked: ReadonlySet<string>;
  nodeOf: (value: string | null) => string;
}

interface Link {
  source: string;
  target: string;
  value: number;
}

const FLOW = 360;
const GAP = 8;
const SPREAD = 14;
const DIMMED = 0.25;

const entryId = (position: number, value: string) => `${position}:=${value}`;
const otherId = (position: number) => `${position}:other`;
const noneId = (position: number) => `${position}:none`;

function column<Row>(
  position: number,
  options: { entries: readonly Entry[]; values: Values<Row>; limit: number },
  data: { rows: readonly Row[]; baseline: readonly Row[]; picked: ReadonlySet<string> },
  open: boolean,
): Column {
  const { n, tallies } = tally(
    options.entries,
    at(options.values, position),
    data.rows,
    data.baseline,
  );
  const ranked = tallies.filter((t) => t.count).toSorted((a, b) => b.count - a.count);
  const shown = open
    ? ranked
    : ranked.filter((t, rank) => rank < options.limit || data.picked.has(t.entry.value));
  const hidden = ranked.length - shown.length;
  const common = (id: string, label: string, size: number) => ({
    id,
    position,
    n,
    label,
    count: size,
  });
  const picks = sum(ranked, (t) => t.count);
  const visible = sum(shown, (t) => t.count);
  const nodes: PathNode[] = [
    ...shown.map((t): PathNode => ({
      ...common(entryId(position, t.entry.value), t.entry.label, t.count),
      kind: "entry",
      entry: t.entry,
      baseShare: t.baseShare,
    })),
    ...(hidden
      ? [
          {
            ...common(otherId(position), `Other (${hidden})`, picks - visible),
            kind: "other" as const,
          },
        ]
      : []),
    ...(n > picks
      ? [{ ...common(noneId(position), "None", n - picks), kind: "none" as const }]
      : []),
  ];
  const kept = new Set(shown.map((t) => t.entry.value));
  return {
    position,
    n,
    nodes,
    hidden,
    total: ranked.length,
    open,
    picked: data.picked,
    nodeOf: (value) => {
      if (value === null) return noneId(position);
      return kept.has(value) ? entryId(position, value) : otherId(position);
    },
  };
}

function links<Row>(columns: Column[], values: Values<Row>, flows: readonly Row[]): Link[] {
  const steps = flows.flatMap((row) => {
    const path = values(row);
    return columns.slice(1).map((to, i) => ({
      source: columns[i]?.nodeOf(path[i] ?? null) ?? "",
      target: to.nodeOf(path[i + 1] ?? null),
    }));
  });
  return flatRollup(
    steps,
    (same) => same.length,
    (step) => step.source,
    (step) => step.target,
  ).map(([source, target, value]) => ({ source, target, value }));
}

interface PathsModel {
  columns: Column[];
  nodes: Map<string, PathNode>;
  flows: Link[];
  compared: boolean;
}

type Folds = ReadonlySet<number>;

const folded: Folds = new Set();

function model<Row>(
  { rowsAt, baseline, picked = [], flows = [] }: PathsData<Row>,
  { entries, values, positions }: PathsOptions<Row>,
  unfolded: Folds,
): PathsModel {
  const columns = Array.from({ length: positions }, (_, position) => {
    const rows = rowsAt(position);
    return column(
      position,
      { entries, values, limit: LIMIT },
      { rows, baseline: baseline ?? rows, picked: picked[position] ?? new Set() },
      unfolded.has(position),
    );
  });
  return {
    columns,
    nodes: new Map(columns.flatMap((c) => c.nodes.map((node) => [node.id, node]))),
    flows: picked.some((chosen) => chosen.size) ? links(columns, values, flows) : [],
    compared: baseline !== undefined,
  };
}

function draw(drawn: PathsModel, positions: number, clickable: boolean) {
  const { columns, flows } = drawn;
  const leaving = rollup(
    flows,
    (out) => sum(out, (link) => link.value),
    (link) => link.source,
  );
  const ribbon = (link: Link) => {
    const from = drawn.nodes.get(link.source);
    const total = leaving.get(link.source) ?? 0;
    return from && total ? (link.value * fraction(from.count, from.n)) / total : 0;
  };
  const grey = css("--color-pill-border");
  const gap = columns.some((c) => c.open) ? SPREAD : GAP;
  const tallest = Math.max(...columns.map((c) => c.nodes.length - 1));
  const picked = new Map(columns.map((c) => [c.position, c.picked]));
  return {
    height: FLOW + tallest * gap,
    option: {
      series: [
        {
          type: "sankey",
          left: 0,
          right: 0,
          top: 4,
          bottom: 4,
          nodeWidth: 12,
          nodeGap: gap,
          layoutIterations: 0,
          draggable: false,
          cursor: clickable ? "pointer" : "default",
          emphasis: { disabled: true },
          labelLayout: { hideOverlap: true },
          label: text(12),
          levels: [{ depth: positions - 1, label: { position: "left" } }],
          data: [...drawn.nodes.values()].map((node) => {
            const chosen = picked.get(node.position) ?? new Set();
            const on = node.kind === "entry" && chosen.has(node.entry.value);
            const lit = on || !chosen.size;
            return {
              id: node.id,
              name: node.id,
              value: fraction(node.count, node.n),
              depth: node.position,
              itemStyle: {
                color: (node.kind === "entry" && node.entry.colour) || grey,
                opacity: lit ? 1 : DIMMED,
                borderColor: css("--color-outline"),
                borderWidth: 0.5,
              },
              label: {
                formatter: `${node.kind === "other" ? `${node.label} ▸` : node.label}  ${percent(fraction(node.count, node.n))}`,
                fontWeight: on ? 600 : 400,
                opacity: lit ? 1 : 0.6,
              },
            };
          }),
          links: flows.map((link) => ({
            source: link.source,
            target: link.target,
            value: ribbon(link),
            lineStyle: { color: "source", opacity: 0.55, curveness: 0.5 },
          })),
        },
      ],
    },
  };
}

function tip(drawn: PathsModel, pointer: Pointer) {
  const { source, target, id } = pointer.data;
  if (pointer.dataType === "node" && id) {
    const node = drawn.nodes.get(id);
    if (!node) return undefined;
    return (
      <ShareTip
        title={`#${node.position + 1} ${node.label}`}
        share={{
          count: node.count,
          n: node.n,
          share: fraction(node.count, node.n),
          base: node.kind === "entry" && drawn.compared ? node.baseShare : undefined,
        }}
      />
    );
  } else if (pointer.dataType === "edge" && source && target) {
    const from = drawn.nodes.get(source);
    const to = drawn.nodes.get(target);
    const value =
      drawn.flows.find((link) => link.source === source && link.target === target)?.value ?? 0;
    if (!from || !to) return undefined;
    return (
      <>
        <b>
          {from.label} → {to.label}
        </b>
        <br />
        {count(value)} ({percent(fraction(value, from.count))} of #{from.position + 1} {from.label})
      </>
    );
  }
  return undefined;
}

export function Paths<Row>({ data, ...options }: PathsOptions<Row> & { data: PathsData<Row> }) {
  const { title, positions, onSelect } = options;
  const [open, setOpen] = useRemembered(title, folded);
  const [host, width] = useWidth();
  const drawn = model(data, options, open);
  const { columns } = drawn;
  const n = columns[0]?.n ?? 0;
  useEChart(host, width ? draw(drawn, positions, onSelect !== undefined) : undefined, {
    tip: (pointer) => tip(drawn, pointer),
    click: (pointer) => {
      const node =
        pointer.dataType === "node" && pointer.data.id
          ? drawn.nodes.get(pointer.data.id)
          : undefined;
      if (node?.kind === "other") setOpen((now) => toggled(now, node.position));
      else if (node?.kind === "entry") onSelect?.(node.position, node.entry.value);
    },
  });
  return (
    <Card title={title} subtitle={`% of ${count(n)}`} wide>
      <HStack alignment="edge" class={tw`mb-line`}>
        {columns.map((c) => (
          <HStack key={c.position} spacing="line">
            <span class={style.label}>#{c.position + 1}</span>
            {c.n === n ? null : <span class={style.subtle}>of {count(c.n)}</span>}
            {c.hidden || c.open ? (
              <Button onClick={() => setOpen((now) => toggled(now, c.position))}>
                {c.open ? `Top ${LIMIT}` : `All ${c.total}`}
              </Button>
            ) : null}
          </HStack>
        ))}
      </HStack>
      <div ref={host} class={PLOT} />
    </Card>
  );
}
