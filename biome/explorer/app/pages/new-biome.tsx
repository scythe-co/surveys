import { BarCard } from "@/bar-card";
import { among, type PageProps, toggle } from "@/kit";
import { NEW_ANSWERED } from "@/schema";
import type { Person } from "@/survey";
import { Bubbles } from "@/ui/charts/bubbles";
import { Cloud } from "@/ui/charts/cloud";
import { Network } from "@/ui/charts/network";
import { chosenValues } from "@/ui/filter/select";

export function NewBiomePage(page: PageProps) {
  const { context, kit: k, view } = page;
  const { vocab } = context.survey;
  const realmColour = new Map(vocab.realm.map((entry) => [entry.value, entry.colour]));
  const coloured = vocab.concept.map((entry) => {
    const colour = entry.realm ? realmColour.get(entry.realm) : undefined;
    return colour ? { ...entry, colour } : entry;
  });
  const selected = chosenValues(view.chosen, "wants", "includes");
  return (
    <>
      <BarCard
        page={page}
        from={k.answeredNew}
        field="wants"
        title="Concepts"
        entries={vocab.concept}
        values={(person) => person.wants}
        minimum={5}
        within={NEW_ANSWERED}
      />
      <BarCard
        page={page}
        from={k.answeredNew}
        title="Realms"
        entries={vocab.realm}
        values={(person) => k.realms(person.wants)}
        minimum={5}
        within={NEW_ANSWERED}
      />
      <Cloud
        title="Words"
        entries={k.newWords}
        values={(person: Person) => person.new_words}
        within={NEW_ANSWERED}
        data={among(k.answeredNew, view)}
      />
      <Bubbles
        title="Concepts by realm"
        entries={vocab.concept}
        values={(person: Person) => person.wants}
        groups={vocab.realm}
        groupOf={(entry) => entry.realm}
        within={NEW_ANSWERED}
        onSelect={toggle(view, "wants")}
        data={{ ...among(k.answeredNew, view), selected }}
      />
      <Network
        title="Concept pairs"
        entries={coloured}
        values={(person: Person) => person.wants}
        within={NEW_ANSWERED}
        onSelect={toggle(view, "wants")}
        data={{ rows: view.rows.filter(k.answeredNew.keep), selected }}
      />
    </>
  );
}
