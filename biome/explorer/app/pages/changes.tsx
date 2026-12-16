import { BarCard } from "@/bar-card";
import { among, type PageProps, toggle, without } from "@/kit";
import { CHANGES_ANSWERED } from "@/schema";
import type { Person } from "@/survey";
import { Cloud } from "@/ui/charts/cloud";
import { Diverging } from "@/ui/charts/diverging";
import { Matrix } from "@/ui/charts/matrix";
import { Scatter } from "@/ui/charts/scatter";
import { Stacked } from "@/ui/charts/stacked";
import { chosenValues, excludedValues } from "@/ui/filter/select";

export function ChangesPage(page: PageProps) {
  const { context, kit: k, view } = page;
  const { people, vocab } = context.survey;
  const { schema } = context;
  const request = (value: string) =>
    vocab.request.find((entry) => entry.value === value) ?? { value, label: value };
  return (
    <>
      <BarCard
        page={page}
        from={k.answeredChanges}
        field="asks"
        title="Biomes"
        entries={vocab.place}
        values={(person) => person.asks}
        minimum={5}
        within={CHANGES_ANSWERED}
      />
      <BarCard
        page={page}
        from={k.answeredChanges}
        field="aspects"
        title="Aspects"
        entries={vocab.aspect}
        values={(person) => person.aspects}
        limit={14}
        minimum={5}
        within={CHANGES_ANSWERED}
      />
      <BarCard
        page={page}
        from={k.answeredChanges}
        field="requests"
        title="Requests"
        entries={vocab.request}
        values={(person) => person.requests}
        minimum={1}
        within={CHANGES_ANSWERED}
      />
      <Stacked
        title="Requests by aspect"
        rows={vocab.aspect}
        parts={vocab.request}
        pairs={(person: Person) =>
          person.ideas.flatMap((idea) =>
            idea.aspect && idea.kind ? [[idea.aspect, idea.kind] as const] : [],
          )
        }
        data={among(k.answeredChanges, view)}
      />
      <Diverging
        title="More vs less by biome"
        rows={vocab.place}
        left={request("reduce")}
        right={request("grow")}
        pairs={(person: Person) =>
          person.ideas.flatMap((idea) =>
            idea.place && idea.kind ? [[idea.place, idea.kind] as const] : [],
          )
        }
        data={among(k.answeredChanges, view)}
      />
      <Cloud
        title="Words"
        entries={k.changeWords}
        values={(person: Person) => person.change_words}
        within={CHANGES_ANSWERED}
        data={among(k.answeredChanges, view)}
      />
      <Matrix
        title="Aspects by biome"
        down={vocab.place}
        across={vocab.aspect}
        pairs={(person: Person) => person.pairs}
        within={CHANGES_ANSWERED}
        data={{ rows: view.rows.filter(k.answeredChanges.keep) }}
      />
      <Scatter
        title="Picks vs changes"
        entries={vocab.place}
        x={{ label: "Favourite", values: (person: Person) => person.loves }}
        y={{
          label: "Biomes",
          values: (person: Person) => person.asks,
          among: k.answeredChanges.keep,
        }}
        onSelect={toggle(view, "asks")}
        data={{
          ...without(people, "asks", view),
          selected: chosenValues(view.chosen, "asks", "includes"),
          excluded: new Set([
            ...excludedValues(schema, view.chosen, "picks"),
            ...excludedValues(schema, view.chosen, "asks"),
          ]),
        }}
      />
    </>
  );
}
