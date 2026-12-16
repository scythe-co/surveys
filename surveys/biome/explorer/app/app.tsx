import type { FunctionComponent } from "preact";
import { useEffect, useMemo, useState } from "preact/hooks";
import { ComparisonLegend } from "@/ui/charts/legend";
import { FilterBuilder } from "@/ui/filter/builder";
import { type Filter, keepConditions, query } from "@/ui/filter/filter";
import type { Schema } from "@/ui/filter/schema";
import { count, percent } from "@/ui/format";
import { ok, type Result } from "@/ui/result";
import { loadFilter, saveFilter } from "@/ui/shell/persist";
import { Remember } from "@/ui/shell/remember";
import { tw } from "@/ui/tw";
import { Button } from "@/ui/widgets/button";
import { Card } from "@/ui/widgets/card";
import * as style from "@/ui/widgets/style";
import { type Context, kit, type PageProps, type View } from "./kit";
import { GROUP_KEY, surveySchema } from "./schema";
import { type Link, Shell, useRoute } from "./shell";
import { loadSurvey, type Person } from "./survey";

const EXAMPLE: Filter = [
  [{ field: "picks", op: "at:1", value: "cherry_grove" }],
  [
    { field: "picks", op: "at:1", value: "lush_caves" },
    { field: "picks", op: "at:2", value: "flower_forest" },
  ],
];

interface Route extends Link {
  Page: FunctionComponent<PageProps>;
}

const mainClass = tw`p-gutter ${style.sections}`;

function GroupBar({
  schema,
  value,
  total,
  onChange,
}: {
  schema: Schema<Person>;
  value: Filter;
  total: number;
  onChange: (filter: Filter) => void;
}) {
  return (
    <div class="sticky top-0 z-10 border-y border-border bg-surface px-gutter py-item empty:hidden">
      <FilterBuilder
        schema={schema}
        value={value}
        onChange={onChange}
        aside={(filter) => {
          const shown = query(schema, filter).length;
          return filter.length ? (
            <span class={`${style.subtle} whitespace-nowrap tabular-nums`}>
              {count(shown)} ({percent(shown / total)})
            </span>
          ) : null;
        }}
        actions={(filter) => (
          <>
            <Button variant="ghost" onClick={() => onChange(EXAMPLE)}>
              Example
            </Button>
            {filter.length ? <ComparisonLegend /> : null}
          </>
        )}
      />
    </div>
  );
}

function Explorer({ context, route }: { context: Context; route: Route }) {
  const { survey, schema } = context;
  const { Page } = route;
  const [group, setGroup] = useState(() => loadFilter(GROUP_KEY));
  const [store] = useState(() => new Map<string, unknown>());
  const pageKit = useMemo(() => kit(context), [context]);
  const edit = (next: Filter) => {
    saveFilter(GROUP_KEY, next);
    setGroup(next);
  };
  const rows = useMemo(() => query(schema, group), [schema, group]);
  const view: View = {
    chosen: group,
    rows,
    grouped: group.length > 0,
    rowsWithout: (keep) => query(schema, keepConditions(group, keep)),
    edit,
  };
  return (
    <>
      <GroupBar schema={schema} value={group} total={survey.people.length} onChange={edit} />
      <main class={mainClass}>
        <div class={style.grid}>
          <Remember store={store} scope={route.name}>
            <Page context={context} kit={pageKit} view={view} />
          </Remember>
        </div>
      </main>
    </>
  );
}

async function loadContext(): Promise<Result<Context>> {
  const loaded = await loadSurvey();
  return loaded.ok ? ok({ survey: loaded.value, schema: surveySchema(loaded.value) }) : loaded;
}

export function App({ routes }: { routes: readonly [Route, ...Route[]] }) {
  const current = useRoute(routes);
  const [loaded, setLoaded] = useState<Result<Context> | undefined>(undefined);
  useEffect(() => {
    loadContext().then(setLoaded);
  }, []);
  return (
    <Shell pages={routes} current={current}>
      {loaded?.ok ? (
        <Explorer context={loaded.value} route={current} />
      ) : (
        <main class={mainClass}>
          {loaded ? (
            <div class={`${style.grid} self-start`}>
              <Card title="Error loading survey data">
                <p class={style.problem}>{loaded.problem}</p>
              </Card>
            </div>
          ) : null}
        </main>
      )}
    </Shell>
  );
}
