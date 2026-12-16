import { count } from "@/ui/format";
import { HStack } from "./stack";
import * as style from "./style";

interface PagerProps {
  page: number;
  pages: number;
  size: number;
  total: number;
  go: (page: number, event: Event) => void;
}

interface Slot {
  at: number;
  gap: boolean;
}

const NEAR = 1;

const visible = (page: number, pages: number): readonly Slot[] => {
  const wanted = [...new Set([0, page - NEAR, page, page + NEAR, pages - 1])]
    .filter((at) => at >= 0 && at < pages)
    .toSorted((a, b) => a - b);
  return wanted.flatMap((at, i) => {
    const before = wanted[i - 1];
    const slot = { at, gap: false };
    return before !== undefined && at - before > 1 ? [{ at, gap: true }, slot] : [slot];
  });
};

function Step({
  label,
  to,
  disabled,
  go,
}: {
  label: "Previous" | "Next";
  to: number;
  disabled: boolean;
  go: PagerProps["go"];
}) {
  return (
    <button
      class={`${style.tab("sm")} disabled:cursor-default disabled:opacity-40`}
      type="button"
      aria-label={label}
      disabled={disabled}
      onClick={(event) => go(to, event)}
    >
      {label === "Previous" ? "‹" : "›"}
    </button>
  );
}

export function Pager({ page, pages, size, total, go }: PagerProps) {
  if (pages <= 1) return null;
  return (
    <HStack as="nav" alignment="edge" spacing="cluster" wrap aria-label="Pagination">
      <span class={`${style.subtle} tabular-nums`}>
        {count(page * size + 1)}–{count(Math.min(total, (page + 1) * size))} of {count(total)}
      </span>
      <span class={style.tabs("sm")}>
        <Step label="Previous" to={page - 1} disabled={page === 0} go={go} />
        {visible(page, pages).map((slot) =>
          slot.gap ? (
            <span key={`gap-${slot.at}`} class="inline-flex items-center px-item text-subtle">
              …
            </span>
          ) : (
            <button
              key={slot.at}
              class={`${style.tab("sm")} tabular-nums`}
              type="button"
              aria-pressed={slot.at === page}
              onClick={(event) => go(slot.at, event)}
            >
              {slot.at + 1}
            </button>
          ),
        )}
        <Step label="Next" to={page + 1} disabled={page === pages - 1} go={go} />
      </span>
    </HStack>
  );
}
