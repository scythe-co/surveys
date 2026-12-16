import { type ComponentChild, Fragment } from "preact";
import { useLayoutEffect, useRef, useState } from "preact/hooks";
import { useDismiss } from "@/ui/shell/dismiss";
import { tw } from "@/ui/tw";
import { Button } from "@/ui/widgets/button";
import { Checklist } from "@/ui/widgets/checklist";
import { HStack, VStack } from "@/ui/widgets/stack";
import * as style from "@/ui/widgets/style";
import {
  addCondition,
  addGroup,
  blankCondition,
  type Draft,
  type DraftCondition,
  nextId,
  removeCondition,
  toDraft,
  toFilter,
  updateCondition,
  withOperator,
} from "./edit";
import { type Condition, describe, type Filter, problemOf, type Value } from "./filter";
import { type AnyOperator, operatorsOf } from "./operators";
import { entriesOf, extent, type FilterField, fieldNamed, type Schema } from "./schema";

interface FilterBuilderProps<Row> {
  schema: Schema<Row>;
  value: Filter;
  aside?: ((filter: Filter) => ComponentChild) | undefined;
  actions?: ((filter: Filter) => ComponentChild) | undefined;
  onChange: (filter: Filter) => void;
}

type Timing = "now" | "later";

interface BuilderState {
  draft: Draft;
  filter: Filter;
  open: boolean;
  searches: ReadonlyMap<number, string>;
  wait: number;
}

type Edit = (update: (condition: Condition) => Condition, timing?: Timing) => void;
type Change = (draft: Draft, timing?: Timing) => void;

const selectClass = tw`${style.select} group-data-invalid:border-red-border!`;
const inputClass = tw`${style.input} group-data-invalid:border-red-border!`;

const TYPING_DELAY = 300;

const toggleLabel = (open: boolean, filled: boolean) => {
  if (open) return "Done";
  return filled ? "Edit" : "+ Add";
};

function Joined<T extends { readonly id: number }>({
  items,
  separator,
  each,
}: {
  items: readonly T[];
  separator: ComponentChild;
  each: (item: T) => ComponentChild;
}) {
  return (
    <>
      {items.map((item, i) => (
        <Fragment key={item.id}>
          {i ? separator : null}
          {each(item)}
        </Fragment>
      ))}
    </>
  );
}

const known = <Row,>(schema: Schema<Row>, name: string) => {
  const found = fieldNamed(schema, name);
  if (!found) throw new Error(`filter builder: unknown field ${name}`);
  return found;
};

const edited = (state: BuilderState, draft: Draft, wait = 0): BuilderState => ({
  ...state,
  draft,
  filter: toFilter(draft),
  wait,
});

const start = (filter: Filter): BuilderState => ({
  draft: toDraft(filter),
  filter,
  open: false,
  searches: new Map(),
  wait: 0,
});

function CategoryOptions<Row>({
  field,
  chosen,
}: {
  field: FilterField<Row>;
  chosen: (value: string) => boolean;
}) {
  return (
    <>
      {entriesOf(field).map((category) => (
        <option key={category.value} value={category.value} selected={chosen(category.value)}>
          {category.label}
        </option>
      ))}
    </>
  );
}

interface EditorProps<Row> {
  schema: Schema<Row>;
  field: FilterField<Row>;
  operator: AnyOperator<Row>;
  value: Value | undefined;
  search: string;
  onFind: (text: string) => void;
  onValue: (value: Value, timing?: Timing) => void;
}

function CategoriesEditor<Row>({ field, value, search, onFind, onValue }: EditorProps<Row>) {
  const box = useRef<HTMLDetailsElement>(null);
  const [open, setOpen] = useState(false);
  useDismiss(box, open, () => setOpen(false));
  const chosen = new Set(Array.isArray(value) ? value : []);
  const categories = entriesOf(field);
  const names = categories.filter((c) => chosen.has(c.value)).map((c) => c.label);
  const needle = search.trim().toLowerCase();
  const flip = (option: string) =>
    onValue(categories.map((c) => c.value).filter((v) => (v === option) !== chosen.has(v)));
  return (
    <details
      ref={box}
      class="relative min-w-0"
      open={open}
      onToggle={(event) => setOpen(event.currentTarget.open)}
    >
      <summary
        class={`${selectClass} block list-none truncate [&::-webkit-details-marker]:hidden`}
        aria-label="Values"
        title={names.join(", ")}
      >
        {names.length ? names.join(", ") : "Choose"}
      </summary>
      <VStack class="absolute top-[calc(100%+var(--spacing-line))] right-0 left-0 z-10 max-h-70 overflow-auto rounded-md border border-control-border bg-surface p-item shadow-popover">
        <Checklist
          label="Values"
          entries={categories.filter((c) => !needle || c.label.toLowerCase().includes(needle))}
          checked={chosen}
          searchable={categories.length > style.SEARCHABLE}
          flip={flip}
          find={onFind}
        />
      </VStack>
    </details>
  );
}

function ValueEditor<Row>(props: EditorProps<Row>) {
  const { schema, field, operator, value, onValue } = props;
  const text = typeof value === "string" ? value : "";
  switch (operator.input) {
    case "category":
      return (
        <select
          class={selectClass}
          aria-label="Value"
          onChange={(event) => onValue(event.currentTarget.value)}
        >
          <CategoryOptions field={field} chosen={(option) => option === value} />
        </select>
      );
    case "categories":
      return <CategoriesEditor {...props} />;
    case "date": {
      const [min, max] = extent(schema, field) ?? [];
      return (
        <input
          class={inputClass}
          type="date"
          aria-label="Value"
          min={min}
          max={max}
          value={text}
          onChange={(event) => onValue(event.currentTarget.value || null)}
        />
      );
    }
    case "text":
      return (
        <input
          class={inputClass}
          type="search"
          aria-label="Value"
          placeholder="Text"
          value={text}
          onInput={(event) => onValue(event.currentTarget.value, "later")}
        />
      );
    case "none":
      return <span />;
  }
}

function ConditionRow<Row>({
  schema,
  condition,
  search,
  onFind,
  onEdit,
  onRemove,
}: {
  schema: Schema<Row>;
  condition: Condition;
  search: string;
  onFind: (text: string) => void;
  onEdit: Edit;
  onRemove: () => void;
}) {
  const field = fieldNamed(schema, condition.field);
  const operators = field ? operatorsOf(field) : [];
  const operator = operators.find((o) => o.id === condition.op);
  const problem = problemOf(schema, condition);
  return (
    <div
      class="group grid grid-cols-[minmax(130px,1fr)_minmax(120px,0.8fr)_minmax(150px,1.6fr)_auto] items-center gap-item max-narrow:grid-cols-2 max-narrow:[&>:nth-child(3)]:col-span-full max-narrow:[&>:nth-child(4)]:col-start-2 max-narrow:[&>:nth-child(4)]:justify-self-end"
      data-invalid={problem ? "" : undefined}
    >
      <select
        class={selectClass}
        aria-label="Field"
        onChange={(event) => {
          const picked = known(schema, event.currentTarget.value);
          onEdit(() => blankCondition(schema, picked));
        }}
      >
        {schema.fields.map((f) => (
          <option key={f.name} value={f.name} selected={f.name === condition.field}>
            {f.label}
          </option>
        ))}
      </select>
      <select
        class={selectClass}
        aria-label="Condition"
        onChange={(event) => {
          const id = event.currentTarget.value;
          onEdit((current) => withOperator(schema, current, id));
        }}
      >
        {operators.map((o) => (
          <option key={o.id} value={o.id} selected={o.id === condition.op}>
            {o.label}
          </option>
        ))}
      </select>
      {field && operator ? (
        <ValueEditor
          key={`${field.name}:${operator.input}`}
          schema={schema}
          field={field}
          operator={operator}
          value={condition.value}
          search={search}
          onFind={onFind}
          onValue={(next, timing) => onEdit((current) => ({ ...current, value: next }), timing)}
        />
      ) : (
        <span />
      )}
      <Button variant="ghost" onClick={onRemove}>
        Remove
      </Button>
      <span class={`${style.problem} col-span-full`}>{problem ?? ""}</span>
    </div>
  );
}

function Chip<Row>({
  schema,
  condition,
  onOpen,
  onRemove,
}: {
  schema: Schema<Row>;
  condition: Condition;
  onOpen: () => void;
  onRemove: () => void;
}) {
  const { text, subject, claim, problem } = describe(schema, condition);
  return (
    <span
      class={`${problem ? tw`border-red-border bg-transparent` : tw`border-accent-shadow bg-accent-wash`} inline-flex h-compact max-w-full items-center rounded-full border text-md text-ink-strong`}
      title={problem ?? text}
    >
      <button type="button" class="cursor-pointer truncate pr-line pl-cluster" onClick={onOpen}>
        {subject ? <span class="mr-line text-muted">{subject}</span> : null}
        {claim}
      </button>
      <button
        type="button"
        class="cursor-pointer pr-cluster pl-line text-muted hover:text-ink-strong"
        aria-label={`Remove ${text}`}
        onClick={onRemove}
      >
        ×
      </button>
    </span>
  );
}

function ChipSummary<Row>({
  schema,
  draft,
  onOpen,
  onRemove,
}: {
  schema: Schema<Row>;
  draft: Draft;
  onOpen: () => void;
  onRemove: (id: number) => void;
}) {
  if (!draft.length) return <span class={style.subtle}>Everyone</span>;
  const boxed = draft.length > 1;
  return (
    <Joined
      items={draft}
      separator={<span class={style.label}>or</span>}
      each={(group) => (
        <span
          class={`${boxed && group.conditions.length > 1 ? tw`rounded-full border border-dashed border-control-hover p-hair` : ""} inline-flex shrink-0 items-center gap-item`}
        >
          <Joined
            items={group.conditions}
            separator={<span class={style.label}>and</span>}
            each={({ id, condition }: DraftCondition) => (
              <Chip
                schema={schema}
                condition={condition}
                onOpen={onOpen}
                onRemove={() => onRemove(id)}
              />
            )}
          />
        </span>
      )}
    />
  );
}

function GroupEditors<Row>({
  schema,
  draft,
  searches,
  onFind,
  change,
}: {
  schema: Schema<Row>;
  draft: Draft;
  searches: ReadonlyMap<number, string>;
  onFind: (id: number, text: string) => void;
  change: Change;
}) {
  const first = schema.fields[0];
  return (
    <Joined
      items={draft}
      separator={<div class={`${style.label} text-center`}>or</div>}
      each={(group) => (
        <VStack class={tw`rounded-lg border border-pill-border bg-pill p-cluster`}>
          <Joined
            items={group.conditions}
            separator={<div class={style.label}>and</div>}
            each={({ id, condition }: DraftCondition) => (
              <ConditionRow
                schema={schema}
                condition={condition}
                search={searches.get(id) ?? ""}
                onFind={(text) => onFind(id, text)}
                onEdit={(update, timing) => change(updateCondition(draft, id, update), timing)}
                onRemove={() => change(removeCondition(draft, id))}
              />
            )}
          />
          <div>
            <Button
              onClick={() => {
                if (first) change(addCondition(draft, group.id, blankCondition(schema, first)));
              }}
            >
              + And
            </Button>
          </div>
        </VStack>
      )}
    />
  );
}

export function FilterBuilder<Row>({
  schema,
  value,
  aside,
  actions,
  onChange,
}: FilterBuilderProps<Row>) {
  const [state, update] = useState(() => start(value));
  const box = useRef<HTMLElement>(null);
  useDismiss(box, state.open, () => update((current) => ({ ...current, open: false })));
  const first = schema.fields[0];

  useLayoutEffect(() => {
    update((current) =>
      current.filter === value
        ? current
        : { ...current, draft: toDraft(value, nextId(current.draft)), filter: value },
    );
  }, [value]);

  useLayoutEffect(() => {
    if (state.filter === value) return;
    const timer = setTimeout(() => onChange(state.filter), state.wait);
    return () => clearTimeout(timer);
  }, [state.filter, state.wait, value, onChange]);

  const toggle = (current: BuilderState): BuilderState => {
    const toggled = { ...current, open: !current.open };
    return toggled.open && !current.draft.length && first
      ? edited(toggled, addGroup(current.draft, blankCondition(schema, first)))
      : toggled;
  };

  const { draft, filter, open } = state;
  const change: Change = (nextDraft, timing = "now") =>
    update((current) => edited(current, nextDraft, timing === "later" ? TYPING_DELAY : 0));
  return (
    <VStack as="section" ref={box} spacing="cluster" class={tw`relative`} aria-label="Group">
      <HStack spacing="cluster" class={tw`min-h-control`}>
        <HStack class={tw`min-w-0 flex-1 overflow-hidden mask-r-from-85% whitespace-nowrap`}>
          <ChipSummary
            schema={schema}
            draft={draft}
            onOpen={() => update((current) => ({ ...current, open: true }))}
            onRemove={(id) => change(removeCondition(draft, id))}
          />
        </HStack>
        {aside?.(filter)}
        <Button aria-expanded={open} onClick={() => update(toggle)}>
          {toggleLabel(open, draft.length > 0)}
        </Button>
      </HStack>
      <VStack
        spacing="cluster"
        class={tw`absolute inset-x-0 top-full z-20 mt-line max-h-[70vh] overflow-auto rounded-lg border border-pill-border bg-surface p-card shadow-popover`}
        hidden={!open}
      >
        <VStack spacing="cluster">
          <GroupEditors
            schema={schema}
            draft={draft}
            searches={state.searches}
            onFind={(id, text) =>
              update((current) => ({
                ...current,
                searches: new Map([...current.searches, [id, text]]),
              }))
            }
            change={change}
          />
        </VStack>
        <HStack wrap="item">
          <Button
            onClick={() => {
              if (first) change(addGroup(draft, blankCondition(schema, first)));
            }}
          >
            + Or
          </Button>
          {actions?.(filter)}
          <Button
            variant="ghost"
            class={tw`ml-auto`}
            hidden={!draft.length}
            onClick={() => update((current) => ({ ...edited(current, []), open: false }))}
          >
            Clear
          </Button>
        </HStack>
      </VStack>
    </VStack>
  );
}
