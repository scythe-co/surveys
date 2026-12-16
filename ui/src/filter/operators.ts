import type { FilterField } from "./schema";

export interface Arguments {
  category: string;
  categories: readonly string[];
  date: string;
  text: string;
  none: null;
}

export type Input = keyof Arguments;

interface Operator<Row, I extends Input = Input> {
  id: string;
  label: string;
  input: I;
  positive: boolean;
  position?: number;
  test: (row: Row, argument: Arguments[I]) => boolean;
}

export type AnyOperator<Row, I extends Input = Input> = { [K in I]: Operator<Row, K> }[I];

function negate<Row, I extends Input>(
  operator: Operator<Row, I>,
  id: string,
  label: string,
): Operator<Row, I> {
  return {
    ...operator,
    id,
    label,
    positive: false,
    test: (row, argument) => !operator.test(row, argument),
  };
}

function anyOf<Row>(
  operator: Operator<Row, "category">,
  id: string,
  label: string,
): Operator<Row, "categories"> {
  return {
    ...operator,
    id,
    label,
    input: "categories",
    test: (row, values) => values.some((value) => operator.test(row, value)),
  };
}

function compare<Row>(
  read: (row: Row) => string | null,
  id: string,
  label: string,
  test: (value: string, argument: string) => boolean,
): Operator<Row, "date"> {
  return {
    id,
    label,
    input: "date",
    positive: false,
    test: (row, argument) => {
      const value = read(row);
      return value !== null && test(value, argument);
    },
  };
}

const contains = <Row>(read: (row: Row) => readonly (string | null)[], id: string, label: string) =>
  ({
    id,
    label,
    input: "category",
    positive: true,
    test: (row, value) => read(row).includes(value),
  }) satisfies Operator<Row, "category">;

function setOperators<Row>(includes: Operator<Row, "category">): AnyOperator<Row>[] {
  const any = anyOf(includes, "includes any of", "includes any of");
  return [
    includes,
    negate(includes, "excludes", "excludes"),
    any,
    negate(any, "includes none of", "includes none of"),
  ];
}

export function operatorsOf<Row>(field: FilterField<Row>): AnyOperator<Row>[] {
  switch (field.kind) {
    case "set":
      return setOperators(contains(field.value, "includes", "includes"));
    case "ranking": {
      const positions = Array.from({ length: field.positions }, (_, position) => {
        const at: Operator<Row, "category"> = {
          id: `at:${position + 1}`,
          label: `#${position + 1} is`,
          input: "category",
          positive: true,
          position,
          test: (row, value) => field.value(row)[position] === value,
        };
        return [
          at,
          negate(at, `not:${position + 1}`, `#${position + 1} is not`),
          anyOf(at, `any:${position + 1}`, `#${position + 1} in`),
        ];
      });
      const tops = Array.from({ length: Math.max(field.positions - 2, 0) }, (_, i) =>
        contains(
          (row: Row) => field.value(row).slice(0, i + 2),
          `top:${i + 2}`,
          `top ${i + 2} includes`,
        ),
      );
      const anywhere = contains(
        (row: Row) => field.value(row).slice(0, field.positions),
        "includes",
        "includes",
      );
      return [...positions.flat(), ...tops, ...setOperators(anywhere)];
    }
    case "date":
      return [
        compare(field.value, "on", "on", (v, a) => v === a),
        compare(field.value, "before", "before", (v, a) => v < a),
        compare(field.value, "after", "after", (v, a) => v > a),
        compare(field.value, "from", "from", (v, a) => v >= a),
        compare(field.value, "until", "until", (v, a) => v <= a),
      ];
    case "boolean":
      return [
        {
          id: "true",
          label: "is yes",
          input: "none",
          positive: true,
          test: (row) => field.value(row) === true,
        },
        {
          id: "false",
          label: "is no",
          input: "none",
          positive: true,
          test: (row) => field.value(row) === false,
        },
      ];
    case "text": {
      const has: Operator<Row, "text"> = {
        id: "contains",
        label: "contains",
        input: "text",
        positive: true,
        test: (row, needle) =>
          field.value(row)?.toLowerCase().includes(needle.toLowerCase()) ?? false,
      };
      return [has, negate(has, "lacks", "does not contain")];
    }
  }
}
