import { cumsum } from "d3-array";
import type { ComponentChild } from "preact";
import type { Dispatch, StateUpdater } from "preact/hooks";
import { highlight } from "@/ui/data/highlight";
import { toggled } from "@/ui/data/sets";
import { countEach, type Entry } from "@/ui/data/tally";
import { count } from "@/ui/format";
import { Masonry } from "@/ui/shell/masonry";
import { useRemembered } from "@/ui/shell/remember";
import { tw } from "@/ui/tw";
import { Button } from "./button";
import { Card } from "./card";
import { Checklist } from "./checklist";
import { Choice } from "./choice";
import { Empty } from "./layout";
import { Pager } from "./pager";
import { HStack, VStack } from "./stack";
import * as style from "./style";

type Item = Readonly<Record<string, string | null>>;

interface Facet {
  key: string;
  title: string;
  entries: readonly Entry[];
}

interface Tag<Row> {
  title: string;
  values: (row: Row) => readonly Entry[];
  facet: string;
}

interface Question<Row> {
  label: string;
  text: (row: Row) => string | null;
  words: (row: Row) => readonly string[];
  tags: readonly Tag<Row>[];
  items: (row: Row) => readonly Item[];
  facets: readonly Facet[];
}

interface AnswersOptions<Row> {
  title: string;
  questions: readonly [Question<Row>, ...Question<Row>[]];
  id: (row: Row) => string;
  people: (row: Row) => readonly Entry[];
}

interface AnswersData<Row> {
  rows: readonly Row[];
}

interface Answer<Row> {
  row: Row;
  id: string;
  question: Question<Row>;
  text: string;
  search: string;
  items: readonly Item[];
}

const tagClass = tw`rounded-sm border px-item py-px text-sm`;
const untaggedClass = tw`border-pill-border bg-pill text-ink-secondary`;
const numberClass = tw`absolute top-cluster right-cluster p-0 font-mono text-sm text-subtle`;
const textClass = tw`text-quote whitespace-pre-line`;

const PAGE = 30;
const COLUMN = 340;
const SPACE = 8;
const SHORT = 5;

const scramble = (id: string): number =>
  [...id].reduce(
    (hash, character) => Math.imul(hash ^ (character.codePointAt(0) ?? 0), 0x01000193),
    0x811c9dc5,
  ) >>> 0;

interface AnswersState {
  question: string;
  query: string;
  page: number;
  checked: Checked;
  opened: ReadonlySet<string>;
  finds: ReadonlyMap<string, string>;
  expanded: ReadonlySet<string>;
}

type Checked = ReadonlyMap<string, ReadonlySet<string>>;

const noValues: ReadonlySet<string> = new Set();

type Update = (state: AnswersState) => AnswersState;

const flip =
  (facet: Facet, value: string): Update =>
  (state) => ({
    ...state,
    checked: new Map([
      ...state.checked,
      [facet.key, toggled(chosenIn(state.checked, facet), value)],
    ]),
    page: 0,
  });

const clear =
  (facets: readonly Facet[]): Update =>
  (state) => ({
    ...state,
    checked: new Map([...state.checked].filter(([key]) => !facets.some((f) => f.key === key))),
    page: 0,
  });

type SetAnswers = Dispatch<StateUpdater<AnswersState>>;

const chosenIn = (checked: Checked, facet: Facet) => checked.get(facet.key) ?? noValues;

const holds = (checked: Checked, item: Item, among: readonly Facet[], skip?: Facet) =>
  among.every(
    (f) => f === skip || !chosenIn(checked, f).size || chosenIn(checked, f).has(item[f.key] ?? ""),
  );

const fits = <Row,>(checked: Checked, answer: Answer<Row>, skip?: Facet) => {
  const among = answer.question.facets;
  return (
    !among.some((f) => f !== skip && chosenIn(checked, f).size) ||
    answer.items.some((item) => holds(checked, item, among, skip))
  );
};

const answersOf = <Row,>(rows: readonly Row[], id: (row: Row) => string, q: Question<Row>) =>
  rows
    .flatMap((row): Answer<Row>[] => {
      const text = q.text(row);
      if (!text) return [];
      return [
        { row, id: id(row), question: q, text, search: text.toLowerCase(), items: q.items(row) },
      ];
    })
    .toSorted((a, b) => scramble(a.id) - scramble(b.id));

const counts = <Row,>(checked: Checked, pool: Answer<Row>[], facet: Facet) =>
  countEach(
    pool.filter((answer) => fits(checked, answer, facet)),
    (answer) =>
      answer.items
        .filter((item) => holds(checked, item, answer.question.facets, facet))
        .flatMap((item) => item[facet.key] ?? []),
  );

interface Tagged {
  facet: Facet;
  entry: Entry;
  title: string;
}

const tagsOf = <Row,>(answer: Answer<Row>): Tagged[] =>
  answer.question.tags.flatMap((tag) => {
    const facet = answer.question.facets.find((f) => f.key === tag.facet);
    return facet ? tag.values(answer.row).map((entry) => ({ facet, entry, title: tag.title })) : [];
  });

function Marked({ needle, text, own }: { needle: string; text: string; own: readonly string[] }) {
  const segments = highlight(text, own, needle);
  const ends = [...cumsum(segments, (segment) => segment.text.length)];
  return (
    <>
      {segments.map((segment, i) =>
        segment.mark ? (
          <mark
            key={ends[i]}
            class={`${segment.mark === "found" ? "bg-yellow-border" : "bg-accent-wash"} rounded-xs text-inherit`}
          >
            {segment.text}
          </mark>
        ) : (
          segment.text
        ),
      )}
    </>
  );
}

function TagButton({ tag, on, onFlip }: { tag: Tagged; on: boolean; onFlip: () => void }) {
  return (
    <button
      class={`${tagClass} ${on ? tw`border-blue-border bg-blue-bg text-blue-fg` : untaggedClass} cursor-pointer hover:border-control-hover`}
      type="button"
      title={`${tag.title}: ${tag.entry.label}`}
      aria-pressed={on}
      onClick={onFlip}
    >
      {tag.entry.label}
    </button>
  );
}

function Corner({
  id,
  others,
  expanded,
  onToggle,
}: {
  id: string;
  others: number;
  expanded: boolean;
  onToggle: () => void;
}) {
  return others ? (
    <button
      class={`${numberClass} cursor-pointer leading-normal after:content-['_▸'] hover:text-accent aria-expanded:text-accent aria-expanded:after:content-['_▾']`}
      type="button"
      title="Other answer"
      aria-expanded={expanded}
      onClick={onToggle}
    >
      #{id}
    </button>
  ) : (
    <span class={numberClass} title={`Response ${id}`}>
      #{id}
    </span>
  );
}

function PersonDots({ entries }: { entries: readonly Entry[] }) {
  return (
    <HStack wrap="line" class={tw`text-sm text-subtle`}>
      {entries.map((entry) => (
        <span key={entry.value}>
          <span
            class="mr-line inline-block size-2 rounded-full shadow-outline"
            style={{ background: entry.colour ?? "var(--color-accent)" }}
          />
          {entry.label}
        </span>
      ))}
    </HStack>
  );
}

function OtherAnswers<Row>({
  needle,
  answer,
  others,
}: {
  needle: string;
  answer: Answer<Row>;
  others: readonly Question<Row>[];
}) {
  return (
    <VStack>
      {others.map((q) => (
        <VStack
          key={q.label}
          spacing="line"
          class={tw`border-l-2 border-accent bg-accent-wash px-cluster py-item`}
        >
          <span class={style.label}>{q.label}</span>
          <p class={textClass}>
            <Marked needle={needle} text={q.text(answer.row) ?? ""} own={q.words(answer.row)} />
          </p>
        </VStack>
      ))}
    </VStack>
  );
}

interface AnswerCardProps<Row> {
  answer: Answer<Row>;
  questions: readonly Question<Row>[];
  people: (row: Row) => readonly Entry[];
  needle: string;
  checked: Checked;
  expanded: boolean;
  onFlip: (facet: Facet, value: string) => void;
  onToggle: () => void;
}

function AnswerCard<Row>({
  answer,
  questions,
  people,
  needle,
  checked,
  expanded,
  onFlip,
  onToggle,
}: AnswerCardProps<Row>) {
  const others = questions.filter((q) => q !== answer.question && q.text(answer.row));
  const tags = tagsOf(answer);
  return (
    <VStack
      as="article"
      class={tw`relative min-w-0 rounded-md border border-border-soft bg-surface-soft p-cluster wrap-anywhere`}
    >
      <Corner id={answer.id} others={others.length} expanded={expanded} onToggle={onToggle} />
      <p class={`${textClass} pr-[4.5em]`}>
        <Marked needle={needle} text={answer.text} own={answer.question.words(answer.row)} />
      </p>
      {tags.length ? (
        <HStack wrap="line">
          {tags.map((tag) => (
            <TagButton
              key={`${tag.facet.key}:${tag.entry.value}`}
              tag={tag}
              on={chosenIn(checked, tag.facet).has(tag.entry.value)}
              onFlip={() => onFlip(tag.facet, tag.entry.value)}
            />
          ))}
        </HStack>
      ) : null}
      <PersonDots entries={people(answer.row)} />
      {expanded ? <OtherAnswers needle={needle} answer={answer} others={others} /> : null}
    </VStack>
  );
}

function FacetSection<Row>({
  facet,
  pool,
  state,
  change,
}: {
  facet: Facet;
  pool: Answer<Row>[];
  state: AnswersState;
  change: SetAnswers;
}) {
  const found = counts(state.checked, pool, facet);
  const values = chosenIn(state.checked, facet);
  const ranked = facet.entries
    .filter((entry) => found.get(entry.value) || values.has(entry.value))
    .toSorted((a, b) => (found.get(b.value) ?? 0) - (found.get(a.value) ?? 0));
  const open = state.opened.has(facet.key);
  const find = open ? (state.finds.get(facet.key) ?? "") : "";
  const visible = ranked.filter((entry, i) =>
    open ? entry.label.toLowerCase().includes(find) : i < SHORT || values.has(entry.value),
  );
  return (
    <VStack as="section" spacing="line" class={tw`border-b border-border-soft pb-cluster`}>
      <h3 class="mb-line text-md font-semibold text-ink-strong">{facet.title}</h3>
      <Checklist
        label={facet.title}
        entries={visible}
        checked={values}
        searchable={open && ranked.length > style.SEARCHABLE}
        flip={(value) => change(flip(facet, value))}
        find={(text) =>
          change((current) => ({
            ...current,
            finds: new Map([...current.finds, [facet.key, text]]),
          }))
        }
        count={(value) => found.get(value) ?? 0}
        message="None"
      />
      <Button
        variant="ghost"
        class={tw`self-start`}
        hidden={ranked.length <= SHORT}
        onClick={() =>
          change((current) => ({ ...current, opened: toggled(current.opened, facet.key) }))
        }
      >
        {open ? "Less" : `More (${ranked.length - SHORT})`}
      </Button>
    </VStack>
  );
}

function FilterAside<Row>({
  facets,
  pool,
  state,
  change,
}: {
  facets: readonly Facet[];
  pool: Answer<Row>[];
  state: AnswersState;
  change: SetAnswers;
}) {
  return (
    <VStack
      as="aside"
      spacing="cluster"
      class={tw`sticky top-cluster max-split:static`}
      hidden={!facets.length}
    >
      <HStack alignment="edge" spacing="none" class={tw`min-h-control`}>
        <span class={style.label}>Filter</span>
        <Button
          variant="ghost"
          hidden={!facets.some((facet) => chosenIn(state.checked, facet).size)}
          onClick={() => change(clear(facets))}
        >
          Clear
        </Button>
      </HStack>
      {facets.map((facet) => (
        <FacetSection key={facet.key} facet={facet} pool={pool} state={state} change={change} />
      ))}
    </VStack>
  );
}

function Results<Row>({
  found,
  state,
  change,
  card,
}: {
  found: Answer<Row>[];
  state: AnswersState;
  change: SetAnswers;
  card: (answer: Answer<Row>) => ComponentChild;
}) {
  const pages = Math.max(1, Math.ceil(found.length / PAGE));
  const page = Math.min(state.page, pages - 1);
  const shown = found.slice(page * PAGE, (page + 1) * PAGE);
  const go = (to: number, event: Event) => {
    change((current) => ({ ...current, page: to }));
    const list =
      event.currentTarget instanceof Element ? event.currentTarget.closest("[data-answers]") : null;
    list?.scrollIntoView({ block: "start" });
  };
  const controls = <Pager page={page} pages={pages} size={PAGE} total={found.length} go={go} />;
  return (
    <VStack spacing="cluster" class={tw`scroll-mt-16`} data-answers="">
      {controls}
      {found.length ? (
        <Masonry
          bricks={shown.map((answer) => ({
            key: `${answer.question.label} ${answer.id}`,
            node: card(answer),
          }))}
          column={COLUMN}
          space={SPACE}
        />
      ) : (
        <Empty message="No matches" />
      )}
      {controls}
    </VStack>
  );
}

export function Answers<Row>({
  title,
  questions,
  id,
  people,
  data: { rows },
}: AnswersOptions<Row> & { data: AnswersData<Row> }) {
  const [firstQuestion] = questions;
  const [state, change] = useRemembered<AnswersState>(title, {
    question: firstQuestion.label,
    query: "",
    page: 0,
    checked: new Map(),
    opened: new Set(),
    finds: new Map(),
    expanded: new Set(),
  });
  const { query } = state;
  const question = questions.find((q) => q.label === state.question) ?? firstQuestion;
  const needle = query.trim().toLowerCase();
  const base = answersOf(rows, id, question).filter((answer) => answer.search.includes(needle));
  const found = base.filter((answer) => fits(state.checked, answer));
  return (
    <Card
      title={title}
      subtitle={`${count(found.length)} answers`}
      wide
      actions={
        <Choice
          options={questions.map((q) => ({ value: q.label, label: q.label }))}
          current={question.label}
          pick={(label) => change((current) => ({ ...current, question: label, page: 0 }))}
          size="sm"
          label="Question"
        />
      }
    >
      <input
        class={style.input}
        type="search"
        aria-label="Search"
        placeholder="Search"
        value={query}
        onInput={(event) => {
          const text = event.currentTarget.value;
          change((current) => ({ ...current, query: text, page: 0 }));
        }}
      />
      <div
        class={tw`grid grid-cols-[220px_minmax(0,1fr)] items-start gap-section has-[>aside[hidden]]:grid-cols-[minmax(0,1fr)] max-split:grid-cols-[minmax(0,1fr)]`}
      >
        <FilterAside facets={question.facets} pool={base} state={state} change={change} />
        <div>
          <Results
            found={found}
            state={state}
            change={change}
            card={(answer) => (
              <AnswerCard
                answer={answer}
                questions={questions}
                people={people}
                needle={needle}
                checked={state.checked}
                expanded={state.expanded.has(answer.id)}
                onFlip={(facet, value) => change(flip(facet, value))}
                onToggle={() =>
                  change((current) => ({
                    ...current,
                    expanded: toggled(current.expanded, answer.id),
                  }))
                }
              />
            )}
          />
        </div>
      </div>
    </Card>
  );
}
