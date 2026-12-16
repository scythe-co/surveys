import type { ComponentChildren } from "preact";
import type { Entry } from "@/ui/data/tally";
import { tw } from "@/ui/tw";
import { HStack } from "@/ui/widgets/stack";

type LegendKey = "line" | "baseline" | "more" | "less" | "fill" | "mark";

const keys = {
  line: tw`h-0 w-3.5 border-t-2 border-accent`,
  baseline: tw`h-0 w-3.5 border-t-2 border-dashed border-subtle`,
  more: tw`h-0 w-3.5 border-t-3 border-blue-border`,
  less: tw`h-0 w-3.5 border-t-3 border-dashed border-red-border`,
  fill: tw`h-2.5 w-3.5 rounded-xs bg-accent shadow-outline`,
  mark: tw`h-3.5 w-0.5 bg-marker`,
} satisfies Record<LegendKey, string>;

export function Legend({ children }: { children: ComponentChildren }) {
  return (
    <HStack alignment="stretch" spacing="section" wrap="line" class={tw`text-md text-muted`}>
      {children}
    </HStack>
  );
}

export const legendKey = (key: LegendKey) => tw`mr-item inline-block align-middle ${keys[key]}`;

export const EVERYONE = "Everyone";

export function Swatches({ entries }: { entries: readonly Entry[] }) {
  return (
    <Legend>
      {entries.map((entry) => (
        <span key={entry.value}>
          <span
            class={legendKey("fill")}
            style={{ background: entry.colour ?? "var(--color-accent)" }}
          />
          {entry.label}
        </span>
      ))}
    </Legend>
  );
}

export function LegendItem({ mark, label }: { mark: LegendKey; label: string }) {
  return (
    <span>
      <span class={legendKey(mark)} />
      {label}
    </span>
  );
}

export function ComparisonLegend() {
  return (
    <Legend>
      <LegendItem mark="fill" label="Group" />
      <LegendItem mark="mark" label={EVERYONE} />
      <span>
        <span class="mr-item text-green-fg">▲</span>more
      </span>
      <span>
        <span class="mr-item text-yellow-fg">▼</span>less
      </span>
    </Legend>
  );
}
