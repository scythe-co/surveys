import type { Condition, Filter } from "@/ui/filter/filter";
import type { Schema } from "@/ui/filter/schema";
import { sameCondition, toggleCondition } from "@/ui/filter/select";
import type { Person, Survey } from "./survey";

export interface View {
  chosen: Filter;
  rows: readonly Person[];
  grouped: boolean;
  rowsWithout: (keep: (condition: Condition) => boolean) => readonly Person[];
  edit: (next: Filter) => void;
}

export interface Context {
  survey: Survey;
  schema: Schema<Person>;
}

export interface PageProps {
  context: Context;
  kit: Kit;
  view: View;
}

type Among = (person: Person) => boolean;

export interface Subset {
  keep: Among;
  people: readonly Person[];
}

export const picksOf = (person: Person) => person.picks;

const notSame = (field: string) => (condition: Condition) =>
  !sameCondition(field, "includes")(condition);

export const toggle = (view: View, field: string) => (value: string) =>
  view.edit(toggleCondition(view.chosen, notSame(field), { field, op: "includes", value }));

export const among = ({ keep, people }: Subset, { rows, grouped }: View) => ({
  rows: rows.filter(keep),
  baseline: grouped ? people : undefined,
});

export const without = (people: readonly Person[], field: string, { rowsWithout }: View) => {
  const rows = rowsWithout(notSame(field));
  return { rows, baseline: rows.length < people.length ? people : undefined };
};

export function kit({ survey }: Context) {
  const { people, vocab } = survey;
  const subset = (keep: Among): Subset => ({ keep, people: people.filter(keep) });
  const realmOf = new Map(
    [...vocab.biome, ...vocab.concept].flatMap((entry) =>
      entry.realm ? [[entry.value, entry.realm] as const] : [],
    ),
  );
  const words = (of: (person: Person) => readonly string[]) =>
    [...new Set(people.flatMap(of))].map((word) => ({ value: word, label: word }));
  return {
    everyone: subset(() => true),
    answeredChanges: subset((person) => person.answered_changes),
    answeredNew: subset((person) => person.answered_new),
    answered: subset((person) => person.answered_changes || person.answered_new),
    changeWords: words((person) => person.change_words),
    newWords: words((person) => person.new_words),
    realms: (values: readonly (string | null)[]) => [
      ...new Set(values.flatMap((value) => (value ? (realmOf.get(value) ?? []) : []))),
    ],
  };
}

type Kit = ReturnType<typeof kit>;
