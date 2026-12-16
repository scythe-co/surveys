import { Bars, type BarsOptions } from "@/ui/charts/bars";
import type { Entry } from "@/ui/data/tally";
import type { Schema } from "@/ui/filter/schema";
import { chosenValues, excludedValues } from "@/ui/filter/select";
import { among, type PageProps, type Subset, toggle, type View } from "./kit";
import { ANSWERED, type Mention, mentioned } from "./schema";
import type { Person } from "./survey";

const marks = (schema: Schema<Person>, field: string, { chosen }: View) => ({
  selected: chosenValues(chosen, field, "includes"),
  excluded: excludedValues(schema, chosen, field),
});

interface BarCardProps extends BarsOptions<Person> {
  page: PageProps;
  from: Subset;
  field?: string;
}

export function BarCard({ page: { context, view }, from, field, ...options }: BarCardProps) {
  return field ? (
    <Bars
      {...options}
      onSelect={toggle(view, field)}
      data={{ ...among(from, view), ...marks(context.schema, field, view) }}
    />
  ) : (
    <Bars {...options} data={among(from, view)} />
  );
}

export function MentionCard({
  page,
  name,
  title,
  entries = page.context.survey.vocab.mentions[name] ?? [],
}: {
  page: PageProps;
  name: Mention;
  title: string;
  entries?: readonly Entry[];
}) {
  return (
    <BarCard
      page={page}
      from={page.kit.answered}
      field={name}
      title={title}
      counts
      entries={entries}
      values={mentioned(name)}
      minimum={5}
      within={ANSWERED}
    />
  );
}
