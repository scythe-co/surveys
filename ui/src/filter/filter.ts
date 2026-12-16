import { err, ok, type Result } from "@/ui/result";
import { type Context, kinds, type Value } from "./inputs";
import { type AnyOperator, type Input, operatorsOf } from "./operators";
import { fieldNamed, type Schema } from "./schema";

export type { Value } from "./inputs";

export interface Condition {
  readonly field: string;
  readonly op: string;
  readonly value?: Value;
}

export type Group = readonly Condition[];
export type Filter = readonly Group[];

interface Checked<Row> {
  test: (row: Row) => boolean;
  subject: string;
  claim: string;
}

interface Description {
  text: string;
  subject?: string;
  claim: string;
  problem?: string;
}

function bind<Row, I extends Input>(
  operator: AnyOperator<Row, I>,
  value: Value | undefined,
  context: Context<Row>,
): Result<Checked<Row>> {
  const kind = kinds[operator.input];
  const parsed = kind.parse(value, context);
  if (!parsed.ok) return err(`${context.field.label} ${parsed.problem}`);
  const argument = parsed.value;
  return ok({
    test: (row) => operator.test(row, argument),
    subject: context.field.label,
    claim: [operator.label, kind.show(argument, context)].filter(Boolean).join(" "),
  });
}

function checkCondition<Row>(schema: Schema<Row>, condition: Condition): Result<Checked<Row>> {
  const field = fieldNamed(schema, condition.field);
  if (!field) return err(`unknown field ${condition.field}`);
  const operator = operatorsOf(field).find((o) => o.id === condition.op);
  if (!operator) return err(`${field.label} has no operator ${condition.op}`);
  return bind(operator, condition.value, { schema, field });
}

function describeChecked<Row>(checked: Result<Checked<Row>>): Description {
  if (!checked.ok)
    return { text: checked.problem, claim: checked.problem, problem: checked.problem };
  const { subject, claim } = checked.value;
  return { text: `${subject} ${claim}`, subject, claim };
}

function matcher<Row>(groups: Result<Checked<Row>>[][]): (row: Row) => boolean {
  if (!groups.length) return () => true;
  const tests = groups.map((group) =>
    group.map((checked) => (checked.ok ? checked.value.test : () => false)),
  );
  return (row) => tests.some((group) => group.every((test) => test(row)));
}

export function problemOf<Row>(schema: Schema<Row>, condition: Condition): string | undefined {
  const checked = checkCondition(schema, condition);
  return checked.ok ? undefined : checked.problem;
}

export function describe<Row>(schema: Schema<Row>, condition: Condition): Description {
  return describeChecked(checkCondition(schema, condition));
}

export function query<Row>(schema: Schema<Row>, filter: Filter): Row[] {
  return schema.rows.filter(
    matcher(filter.map((group) => group.map((condition) => checkCondition(schema, condition)))),
  );
}

const matchesEveryone = (filter: Filter) => !filter.length || filter.some((group) => !group.length);

const groupKey = (group: Group) =>
  JSON.stringify(group.map(({ field, op, value }) => [field, op, value ?? null]));

export function keepConditions(
  filter: Filter,
  keep: (condition: Condition) => boolean,
  added: Group = [],
): Filter {
  const kept = filter.map((group) => group.filter(keep));
  if (matchesEveryone(kept)) return added.length ? [added] : [];
  const distinct = new Map(kept.map((group) => [groupKey(group), group]));
  return [...distinct.values()].map((group) => [...group, ...added]);
}
