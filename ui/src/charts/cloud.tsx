import { type Entry, type Sample, type Tally, tally, type Values } from "@/ui/data/tally";
import { count, liftTone } from "@/ui/format";
import { useRemembered } from "@/ui/shell/remember";
import { tooltip } from "@/ui/shell/tooltip";
import { Card } from "@/ui/widgets/card";
import { Choice, type Option } from "@/ui/widgets/choice";
import { Empty } from "@/ui/widgets/layout";
import { ShareTip } from "./tip";

const LIMIT = 40;

interface CloudOptions<Row> {
  title: string;
  entries: readonly Entry[];
  values: Values<Row>;
  within?: string;
}

const SMALLEST = 12;
const LARGEST = 30;

type Forms = "separate" | "merged";

const FORMS: readonly Option<Forms>[] = [
  { value: "separate", label: "Separate" },
  { value: "merged", label: "Merged" },
];

const singulars = (word: string) => {
  const head = word.slice(0, word.lastIndexOf(" ") + 1);
  const last = word.slice(head.length);
  const stems = [
    last.endsWith("s") && !last.endsWith("ss") ? last.slice(0, -1) : undefined,
    last.endsWith("es") ? last.slice(0, -2) : undefined,
    last.endsWith("ies") ? `${last.slice(0, -3)}y` : undefined,
  ];
  return stems.flatMap((stem) => (stem ? [`${head}${stem}`] : []));
};

const tones = {
  green: "text-green-fg",
  yellow: "text-yellow-fg",
  neutral: "text-accent",
};

const tone = (t: Tally, compared: boolean) => tones[compared ? liftTone(t.lift) : "neutral"];

function CloudWord({
  tally: t,
  n,
  compared,
  size,
}: {
  tally: Tally;
  n: number;
  compared: boolean;
  size: number;
}) {
  const tip = tooltip(() => (
    <ShareTip
      title={t.entry.label}
      share={{ count: t.count, n, share: t.share, base: compared ? t.baseShare : undefined }}
    />
  ));
  return (
    <span
      class={`${tone(t, compared)} cursor-default leading-tight font-medium`}
      style={{ fontSize: `${size}px` }}
      onPointerMove={tip.move}
      onPointerLeave={tip.leave}
    >
      {t.entry.label}
    </span>
  );
}

export function Cloud<Row>({
  title,
  entries,
  values,
  within,
  data: { rows, baseline },
}: CloudOptions<Row> & { data: Sample<Row> }) {
  const known = new Set(entries.map((entry) => entry.value));
  const merge = (word: string) => singulars(word).find((stem) => known.has(stem)) ?? word;
  const mergedEntries = [...new Set(entries.map((entry) => merge(entry.value)))].map((word) => ({
    value: word,
    label: word,
  }));
  const mergedValues: Values<Row> = (row) => values(row).map((value) => value && merge(value));
  const [forms, setForms] = useRemembered<Forms>(title, "merged");
  const result =
    forms === "merged"
      ? tally(mergedEntries, mergedValues, rows, baseline)
      : tally(entries, values, rows, baseline);
  const shown = result.tallies
    .filter((t) => t.count > 0)
    .toSorted((a, b) => b.count - a.count)
    .slice(0, LIMIT);
  const top = Math.max(...shown.map((t) => t.count), 1);
  const bottom = Math.min(...shown.map((t) => t.count), top);
  const scale = (counted: number) => Math.sqrt((counted - bottom) / Math.max(top - bottom, 1));
  const compared = baseline !== undefined;
  return (
    <Card
      title={title}
      subtitle={within ? `${within} (${count(result.n)})` : count(result.n)}
      actions={<Choice options={FORMS} current={forms} pick={setForms} size="sm" />}
    >
      {shown.length ? (
        <div class="flex flex-wrap items-baseline justify-center gap-x-cluster gap-y-line py-item">
          {shown.map((t) => (
            <CloudWord
              key={t.entry.value}
              tally={t}
              n={result.n}
              compared={compared}
              size={SMALLEST + (LARGEST - SMALLEST) * scale(t.count)}
            />
          ))}
        </div>
      ) : (
        <Empty />
      )}
    </Card>
  );
}
