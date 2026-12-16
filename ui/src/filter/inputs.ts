import { err, ok, type Result } from "@/ui/result";
import type { Arguments, Input } from "./operators";
import { entriesOf, extent, type FilterField, type Schema } from "./schema";

export type Value = string | readonly string[] | null;

export interface Context<Row> {
  schema: Schema<Row>;
  field: FilterField<Row>;
}

interface InputKind<I extends Input> {
  parse: <Row>(value: Value | undefined, context: Context<Row>) => Result<Arguments[I]>;
  show: <Row>(argument: Arguments[I], context: Context<Row>) => string;
  initial: <Row>(context: Context<Row>) => Value;
  carry: (value: Value | undefined) => Value | undefined;
}

const given = (value: Value | undefined) =>
  value == null || value === "" ? "" : `, not ${String(value)}`;

const ISO_DATE = /^\d{4}-\d{2}-\d{2}$/;

const keep = (): undefined => undefined;

const labelOf = <Row>({ field }: Context<Row>, value: string) =>
  entriesOf(field).find((entry) => entry.value === value)?.label ?? "";

export const kinds: { [I in Input]: InputKind<I> } = {
  category: {
    parse: (value, { field }) =>
      typeof value === "string" && entriesOf(field).some((entry) => entry.value === value)
        ? ok(value)
        : err(`unknown: ${String(value)}`),
    show: (value, context) => labelOf(context, value),
    initial: ({ field }) => entriesOf(field)[0]?.value ?? null,
    carry: (value) => (Array.isArray(value) && value.length ? value[0] : undefined),
  },
  categories: {
    parse: (value, { field }) => {
      const values: readonly string[] = Array.isArray(value) ? value : [];
      if (!values.length) return err("needs a value");
      const known = new Set(entriesOf(field).map((entry) => entry.value));
      const unknown = values.filter((v) => !known.has(v));
      return unknown.length ? err(`unknown: ${unknown.join(", ")}`) : ok(values);
    },
    show: (values, context) => values.map((value) => labelOf(context, value)).join(", "),
    initial: ({ field }) =>
      entriesOf(field)
        .slice(0, 1)
        .map((entry) => entry.value),
    carry: (value) => (typeof value === "string" ? [value] : undefined),
  },
  date: {
    parse: (value) =>
      typeof value === "string" && ISO_DATE.test(value)
        ? ok(value)
        : err(`needs a YYYY-MM-DD date${given(value)}`),
    show: (date) => date,
    initial: ({ schema, field }) => extent(schema, field)?.[0] ?? null,
    carry: keep,
  },
  text: {
    parse: (value) => (typeof value === "string" && value ? ok(value) : err("needs text")),
    show: (text) => `“${text}”`,
    initial: () => "",
    carry: keep,
  },
  none: {
    parse: () => ok(null),
    show: () => "",
    initial: () => null,
    carry: keep,
  },
};
