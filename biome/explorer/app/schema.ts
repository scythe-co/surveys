import type { Schema } from "@/ui/filter/schema";
import type { Person, Survey } from "./survey";

export const GROUP_KEY = "biome-survey:group";
export const PICKS = 3;
export const CHANGES_ANSWERED = "Changes answered";
export const NEW_ANSWERED = "New biome answered";
export const ANSWERED = "Answered";

const MENTIONS = [
  { name: "mobs", label: "Mobs" },
  { name: "trees", label: "Trees" },
  { name: "wood", label: "Wood colours" },
  { name: "promises", label: "Promises" },
] as const;

export type Mention = (typeof MENTIONS)[number]["name"];

export const mentioned = (name: Mention) => (person: Person) => person.mentions[name] ?? [];

export function surveySchema({ people, vocab }: Survey): Schema<Person> {
  return {
    rows: people,
    fields: [
      {
        kind: "ranking",
        name: "picks",
        label: "Favourites",
        entries: vocab.biome,
        positions: PICKS,
        value: (person) => person.picks,
      },
      {
        kind: "set",
        name: "asks",
        label: "Biomes",
        entries: vocab.place,
        value: (person) => person.asks,
      },
      {
        kind: "set",
        name: "aspects",
        label: "Aspects",
        entries: vocab.aspect,
        value: (person) => person.aspects,
      },
      {
        kind: "set",
        name: "requests",
        label: "Requests",
        entries: vocab.request,
        value: (person) => person.requests,
      },
      {
        kind: "set",
        name: "wants",
        label: "Concepts",
        entries: vocab.concept,
        value: (person) => person.wants,
      },
      ...MENTIONS.map(({ name, label }) => ({
        kind: "set" as const,
        name,
        label,
        entries: vocab.mentions[name] ?? [],
        value: mentioned(name),
      })),
      {
        kind: "boolean",
        name: "answered_changes",
        label: CHANGES_ANSWERED,
        value: (person) => person.answered_changes,
      },
      {
        kind: "boolean",
        name: "answered_new",
        label: NEW_ANSWERED,
        value: (person) => person.answered_new,
      },
      { kind: "date", name: "day", label: "Date", value: (person) => person.day },
      { kind: "text", name: "changes", label: "Changes", value: (person) => person.changes },
      {
        kind: "text",
        name: "new_biome",
        label: "New biome",
        value: (person) => person.new_biome,
      },
    ],
  };
}
