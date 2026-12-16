import { BarCard } from "@/bar-card";
import { among, type PageProps, picksOf, toggle, without } from "@/kit";
import { PICKS } from "@/schema";
import type { Person } from "@/survey";
import { Curve } from "@/ui/charts/curve";
import { MapChart } from "@/ui/charts/map";
import { Paths } from "@/ui/charts/paths";
import type { Condition } from "@/ui/filter/filter";
import type { Schema } from "@/ui/filter/schema";
import {
  excludedValues,
  focusValues,
  picksAt,
  positionOf,
  toggleCondition,
} from "@/ui/filter/select";

const POSITIONS = Array.from({ length: PICKS }, (_, position) => position);

const beforePosition =
  (schema: Schema<Person>, position: number) =>
  (condition: Condition): boolean => {
    const at = condition.field === "picks" ? positionOf(schema, condition) : undefined;
    return at === undefined || at < position;
  };

export function FavouritesPage(page: PageProps) {
  const { context, kit: k, view } = page;
  const { people, vocab, pairs } = context.survey;
  const { schema } = context;
  const biomeRealms = new Set(vocab.biome.flatMap((entry) => entry.realm ?? []));
  return (
    <>
      <BarCard
        page={page}
        from={k.everyone}
        field="picks"
        title="Favourites"
        entries={vocab.biome}
        values={picksOf}
        split={PICKS}
      />
      <BarCard
        page={page}
        from={k.everyone}
        title="Dimensions"
        entries={vocab.realm.filter((entry) => biomeRealms.has(entry.value))}
        values={(person) => k.realms(person.picks)}
      />
      <Curve
        title="Top picks share"
        entries={vocab.biome}
        values={picksOf}
        data={among(k.everyone, view)}
      />
      <Paths
        title="Pick order"
        entries={vocab.biome}
        values={picksOf}
        positions={PICKS}
        onSelect={(position, value) =>
          view.edit(
            toggleCondition(view.chosen, beforePosition(schema, position), {
              field: "picks",
              op: `at:${position + 1}`,
              value,
            }),
          )
        }
        data={{
          rowsAt: (position) => view.rowsWithout(beforePosition(schema, position)),
          baseline: view.grouped ? people : undefined,
          picked: POSITIONS.map((position) => picksAt(schema, view.chosen, "picks", position)),
          flows: view.rows,
        }}
      />
      <MapChart
        title="Biome pairs"
        entries={vocab.biome}
        values={picksOf}
        pairs={pairs}
        onSelect={toggle(view, "picks")}
        data={{
          ...without(people, "picks", view),
          focus: focusValues(schema, view.chosen, "picks"),
          excluded: excludedValues(schema, view.chosen, "picks"),
        }}
      />
    </>
  );
}
