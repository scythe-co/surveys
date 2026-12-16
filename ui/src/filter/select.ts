import { intersection } from "d3-array";
import { type Condition, type Filter, keepConditions } from "./filter";
import { type AnyOperator, operatorsOf } from "./operators";
import { fieldNamed, type Schema } from "./schema";

function operatorOf<Row>(schema: Schema<Row>, condition: Condition): AnyOperator<Row> | undefined {
  const field = fieldNamed(schema, condition.field);
  return field ? operatorsOf(field).find((operator) => operator.id === condition.op) : undefined;
}

const valuesOf = (condition: Condition): string[] => {
  if (typeof condition.value === "string") return [condition.value];
  return Array.isArray(condition.value) ? [...condition.value] : [];
};

export const sameCondition = (field: string, op: string) => (condition: Condition) =>
  condition.field === field && condition.op === op;

const valuesWhere = (group: readonly Condition[], keep: (condition: Condition) => boolean) =>
  new Set(group.filter(keep).flatMap(valuesOf));

export function chosenValues(filter: Filter, field: string, op: string): Set<string> {
  return valuesWhere(filter.flat(), sameCondition(field, op));
}

export function focusValues<Row>(schema: Schema<Row>, filter: Filter, field: string): Set<string> {
  return valuesWhere(filter.flat(), (c) => c.field === field && !!operatorOf(schema, c)?.positive);
}

export function positionOf<Row>(schema: Schema<Row>, condition: Condition): number | undefined {
  const operator = operatorOf(schema, condition);
  return operator?.positive ? operator.position : undefined;
}

export function picksAt<Row>(
  schema: Schema<Row>,
  filter: Filter,
  field: string,
  position: number,
): Set<string> {
  return valuesWhere(filter.flat(), (c) => c.field === field && positionOf(schema, c) === position);
}

export function toggleCondition(
  filter: Filter,
  keep: (condition: Condition) => boolean,
  condition: Condition,
): Filter {
  const current = chosenValues(filter, condition.field, condition.op);
  const only =
    typeof condition.value === "string" && current.size === 1 && current.has(condition.value);
  return keepConditions(filter, keep, only ? [] : [condition]);
}

function excludes<Row>(schema: Schema<Row>, condition: Condition): boolean {
  const operator = operatorOf(schema, condition);
  return (
    !!operator &&
    !operator.positive &&
    operator.position === undefined &&
    (operator.input === "category" || operator.input === "categories")
  );
}

export function excludedValues<Row>(
  schema: Schema<Row>,
  filter: Filter,
  field: string,
): Set<string> {
  const [first, ...rest] = filter.map((group) =>
    valuesWhere(group, (c) => c.field === field && excludes(schema, c)),
  );
  return first ? intersection(first, ...rest) : new Set();
}
