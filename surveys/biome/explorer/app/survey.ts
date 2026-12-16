import * as v from "valibot";
import { err, ok, type Result } from "@/ui/result";

const text = v.string();
const optionalText = v.nullable(text);
const strings = v.array(text);

const entry = v.object({
  value: text,
  label: text,
  colour: v.exactOptional(text),
  place: v.exactOptional(text),
  realm: v.exactOptional(text),
  original: v.exactOptional(text),
  village: v.exactOptional(v.boolean()),
  vote: v.exactOptional(text),
  x: v.exactOptional(v.number()),
  y: v.exactOptional(v.number()),
});

const person = v.object({
  id: text,
  day: optionalText,
  picks: v.array(optionalText),
  answered_changes: v.boolean(),
  answered_new: v.boolean(),
  changes: optionalText,
  new_biome: optionalText,
  loves: strings,
  asks: strings,
  aspects: strings,
  requests: strings,
  pairs: v.array(v.tuple([text, text])),
  ideas: v.array(v.object({ aspect: optionalText, kind: optionalText, place: optionalText })),
  wants: strings,
  change_words: strings,
  new_words: strings,
  mentions: v.record(text, strings),
  mob_places: v.array(v.tuple([text, text])),
  villages: strings,
});

const vocab = v.object({
  biome: v.array(entry),
  place: v.array(entry),
  aspect: v.array(entry),
  request: v.array(entry),
  realm: v.array(entry),
  concept: v.array(entry),
  mentions: v.record(text, v.array(entry)),
});

const pair = v.object({ a: text, b: text, lift: v.number() });

const signature = v.object({
  biome: text,
  word: text,
  count: v.number(),
  fans: v.number(),
  people: v.number(),
  writers: v.number(),
});

export type Person = v.InferOutput<typeof person>;

export interface Survey {
  people: Person[];
  vocab: v.InferOutput<typeof vocab>;
  pairs: v.InferOutput<typeof pair>[];
  signatures: v.InferOutput<typeof signature>[];
}

const failed = (name: string, problem: string): never => {
  throw new Error(`${name}: ${problem}`);
};

async function load<S extends v.GenericSchema>(name: string, schema: S) {
  const response = await fetch(`./data/${name}`);
  if (!response.ok) return failed(name, `${response.status} ${response.statusText}`);
  const value: unknown = await response.json().catch(() => failed(name, "expected JSON"));
  const parsed = v.safeParse(schema, value);
  return parsed.success ? parsed.output : failed(name, v.summarize(parsed.issues));
}

export async function loadSurvey(): Promise<Result<Survey>> {
  try {
    const [people, words, pairs, signatures] = await Promise.all([
      load("people.json", v.array(person)),
      load("vocab.json", vocab),
      load("pairs.json", v.array(pair)),
      load("signatures.json", v.array(signature)),
    ]);
    return ok({ people, vocab: words, pairs, signatures });
  } catch (error) {
    return err(error instanceof Error ? error.message : String(error));
  }
}
