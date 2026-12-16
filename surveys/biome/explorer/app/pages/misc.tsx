import { BarCard, MentionCard } from "@/bar-card";
import { among, type PageProps, picksOf } from "@/kit";
import { CHANGES_ANSWERED } from "@/schema";
import type { Person, Survey } from "@/survey";
import { Columns } from "@/ui/charts/columns";
import { Heatmap } from "@/ui/charts/heatmap";
import { Lifts } from "@/ui/charts/lifts";
import { Matrix } from "@/ui/charts/matrix";
import { Rates } from "@/ui/charts/rates";
import { Signatures } from "@/ui/charts/signatures";
import { Versus } from "@/ui/charts/versus";

type Vocab = Survey["vocab"];

const NO_VILLAGE = { value: "none", label: "No village", colour: "var(--color-accent)" };
const HAS_VILLAGE = { value: "has", label: "Has a village", colour: "var(--color-subtle)" };

const asking = (aspect: string) => (person: Person) =>
  person.pairs.flatMap(([place, asked]) => (asked === aspect ? [place] : []));

const NEEDS = [
  { label: "Mobs", value: asking("mobs") },
  { label: "Structures", value: asking("structures") },
  { label: "Plants", value: asking("vegetation") },
  { label: "Terrain", value: asking("terrain") },
  { label: "Atmosphere", value: asking("atmosphere") },
  { label: "Updates", value: asking("general:update") },
];

const villages = ({ place }: Vocab) =>
  place.map((entry) => ({
    ...entry,
    colour: (entry.village ? HAS_VILLAGE : NO_VILLAGE).colour,
  }));

const voteLosers = ({ mentions }: Vocab) =>
  (mentions["mobs"] ?? []).flatMap((entry) =>
    entry.vote ? [{ ...entry, label: `${entry.label} (${entry.vote})` }] : [],
  );

const variants = ({ biome }: Vocab) =>
  biome.flatMap((entry) => {
    const original = biome.find((other) => other.value === entry.original);
    return original ? [[original, entry] as const] : [];
  });

const signatureWords = ({ vocab, signatures }: Survey) =>
  vocab.biome.flatMap((entry) => {
    const words = signatures.filter((found) => found.biome === entry.value);
    return words.length ? [{ entry, words }] : [];
  });

export function MiscPage(page: PageProps) {
  const { context, kit: k, view } = page;
  const { people, vocab, pairs } = context.survey;
  return (
    <>
      <Versus
        title="Originals vs variants"
        pairs={variants(vocab)}
        values={picksOf}
        data={among(k.everyone, view)}
      />
      <Signatures title="Signature words" rows={signatureWords(context.survey)} />
      <Lifts
        title="Pair lift"
        entries={vocab.biome}
        values={picksOf}
        pairs={pairs}
        data={{ rows: people }}
      />
      <BarCard
        page={page}
        from={k.everyone}
        field="picks"
        title="Least picked"
        counts
        entries={vocab.biome}
        values={picksOf}
        ascending
      />
      <MentionCard page={page} name="mobs" title="Mobs" />
      <BarCard
        page={page}
        from={k.answeredChanges}
        title="Villages wanted"
        counts
        entries={villages(vocab)}
        values={(person) => person.villages}
        legend={[NO_VILLAGE, HAS_VILLAGE]}
        minimum={5}
        within={CHANGES_ANSWERED}
      />
      <Rates
        title="Biomes that need"
        subtitle="% of people asking about each biome"
        entries={vocab.place}
        values={(person: Person) => person.asks}
        parts={NEEDS}
        minimum={40}
        data={among(k.answeredChanges, view)}
      />
      <MentionCard page={page} name="mobs" title="Vote losers" entries={voteLosers(vocab)} />
      <MentionCard page={page} name="promises" title="Still waiting" />
      <MentionCard page={page} name="trees" title="Trees wanted" />
      <MentionCard page={page} name="wood" title="Wood colours wanted" />
      <Matrix
        title="Mobs by biome"
        down={vocab.mentions["mobs"] ?? []}
        across={vocab.place}
        pairs={(person: Person) => person.mob_places.map(([place, mob]) => [mob, place] as const)}
        within={CHANGES_ANSWERED}
        data={{ rows: view.rows.filter(k.answeredChanges.keep) }}
      />
      <Columns
        title="List position"
        entries={vocab.biome}
        values={picksOf}
        data={among(k.everyone, view)}
      />
      <Heatmap
        title="Pair heatmap"
        entries={vocab.biome}
        values={picksOf}
        data={among(k.everyone, view)}
      />
    </>
  );
}
