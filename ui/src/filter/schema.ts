import { extent as extentOf } from "d3-array";
import type { Entry } from "@/ui/data/tally";

interface Named {
  name: string;
  label: string;
}

interface SetField<Row> extends Named {
  kind: "set";
  entries: readonly Entry[];
  value: (row: Row) => readonly string[];
}

interface RankingField<Row> extends Named {
  kind: "ranking";
  entries: readonly Entry[];
  positions: number;
  value: (row: Row) => readonly (string | null)[];
}

interface DateField<Row> extends Named {
  kind: "date";
  value: (row: Row) => string | null;
}

interface BooleanField<Row> extends Named {
  kind: "boolean";
  value: (row: Row) => boolean | null;
}

interface TextField<Row> extends Named {
  kind: "text";
  value: (row: Row) => string | null;
}

export type FilterField<Row> =
  SetField<Row> | RankingField<Row> | DateField<Row> | BooleanField<Row> | TextField<Row>;

export interface Schema<Row> {
  rows: readonly Row[];
  fields: readonly FilterField<Row>[];
}

export function fieldNamed<Row>(schema: Schema<Row>, name: string): FilterField<Row> | undefined {
  return schema.fields.find((field) => field.name === name);
}

export function entriesOf<Row>(field: FilterField<Row>): readonly Entry[] {
  return "entries" in field ? field.entries : [];
}

export function extent<Row>(
  schema: Schema<Row>,
  field: FilterField<Row>,
): [string, string] | undefined {
  if (field.kind !== "date") return undefined;
  const [low, high] = extentOf(schema.rows, field.value);
  return low === undefined || high === undefined ? undefined : [low, high];
}
