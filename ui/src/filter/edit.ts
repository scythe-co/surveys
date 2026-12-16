import type { Condition, Filter } from "./filter";
import { kinds } from "./inputs";
import { operatorsOf } from "./operators";
import { type FilterField, fieldNamed, type Schema } from "./schema";

export interface DraftCondition {
  readonly id: number;
  readonly condition: Condition;
}

interface DraftGroup {
  readonly id: number;
  readonly conditions: readonly DraftCondition[];
}

export type Draft = readonly DraftGroup[];

const idsOf = (draft: Draft) =>
  draft.flatMap((group) => [group.id, ...group.conditions.map((item) => item.id)]);

export const nextId = (draft: Draft): number => Math.max(0, ...idsOf(draft)) + 1;

export const toDraft = (filter: Filter, firstId = 1): Draft =>
  filter.reduce<{ next: number; draft: readonly DraftGroup[] }>(
    ({ next, draft }, group) => ({
      next: next + group.length + 1,
      draft: [
        ...draft,
        { id: next, conditions: group.map((condition, i) => ({ id: next + 1 + i, condition })) },
      ],
    }),
    { next: firstId, draft: [] },
  ).draft;

export function toFilter(draft: Draft): Filter {
  return draft.map((group) => group.conditions.map(({ condition }) => condition));
}

export function addGroup(draft: Draft, condition: Condition): Draft {
  const id = nextId(draft);
  return [...draft, { id, conditions: [{ id: id + 1, condition }] }];
}

export function addCondition(draft: Draft, groupId: number, condition: Condition): Draft {
  return draft.map((group) =>
    group.id === groupId
      ? { ...group, conditions: [...group.conditions, { id: nextId(draft), condition }] }
      : group,
  );
}

export function updateCondition(
  draft: Draft,
  id: number,
  update: (condition: Condition) => Condition,
): Draft {
  return draft.map((group) => ({
    ...group,
    conditions: group.conditions.map((item) =>
      item.id === id ? { id, condition: update(item.condition) } : item,
    ),
  }));
}

export function removeCondition(draft: Draft, id: number): Draft {
  return draft.flatMap((group) => {
    const conditions = group.conditions.filter((item) => item.id !== id);
    if (conditions.length === group.conditions.length) return [group];
    return conditions.length ? [{ ...group, conditions }] : [];
  });
}

export function blankCondition<Row>(schema: Schema<Row>, field: FilterField<Row>): Condition {
  const operator = operatorsOf(field)[0];
  if (!operator) return { field: field.name, op: "", value: null };
  return {
    field: field.name,
    op: operator.id,
    value: kinds[operator.input].initial({ schema, field }),
  };
}

export function withOperator<Row>(
  schema: Schema<Row>,
  condition: Condition,
  op: string,
): Condition {
  const field = fieldNamed(schema, condition.field);
  const operators = field ? operatorsOf(field) : [];
  const current = operators.find((o) => o.id === condition.op);
  const next = operators.find((o) => o.id === op);
  if (!field || !next || next.input === current?.input) return { ...condition, op };
  const kind = kinds[next.input];
  return {
    ...condition,
    op,
    value: kind.carry(condition.value) ?? kind.initial({ schema, field }),
  };
}
