import { useMemo } from "preact/hooks";
import type { PageProps } from "@/kit";
import type { Person, Survey } from "@/survey";
import type { Entry } from "@/ui/data/tally";
import { Answers } from "@/ui/widgets/answers";

const picked = (entries: readonly Entry[], values: readonly string[]) => {
  const wanted = new Set(values);
  return entries.filter((entry) => wanted.has(entry.value));
};

function questionsOf({ vocab }: Survey) {
  return [
    {
      label: "Changes",
      text: (person: Person) => person.changes,
      words: (person: Person) => person.change_words,
      tags: [
        {
          title: "Aspects",
          values: (person: Person) => picked(vocab.aspect, person.aspects),
          facet: "aspect",
        },
        {
          title: "Requests",
          values: (person: Person) => picked(vocab.request, person.requests),
          facet: "kind",
        },
        {
          title: "Biomes",
          values: (person: Person) => picked(vocab.place, person.asks),
          facet: "place",
        },
      ],
      items: (person: Person) => person.ideas,
      facets: [
        { key: "aspect", title: "Aspect", entries: vocab.aspect },
        { key: "kind", title: "Request", entries: vocab.request },
        { key: "place", title: "Biome", entries: vocab.place },
      ],
    },
    {
      label: "New biome",
      text: (person: Person) => person.new_biome,
      words: (person: Person) => person.new_words,
      tags: [
        {
          title: "Concepts",
          values: (person: Person) => picked(vocab.concept, person.wants),
          facet: "concept",
        },
      ],
      items: (person: Person) => person.wants.map((concept) => ({ concept })),
      facets: [{ key: "concept", title: "Concept", entries: vocab.concept }],
    },
  ] as const;
}

export function AnswersPage({ context: { survey }, view }: PageProps) {
  const questions = useMemo(() => questionsOf(survey), [survey]);
  const biomes = useMemo(
    () => new Map(survey.vocab.biome.map((entry) => [entry.value, entry])),
    [survey],
  );
  return (
    <Answers
      title="Changes"
      id={(person) => person.id}
      people={(person) => person.picks.flatMap((pick) => (pick ? (biomes.get(pick) ?? []) : []))}
      questions={questions}
      data={{ rows: view.rows }}
    />
  );
}
