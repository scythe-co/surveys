import type { Entry } from "@/ui/data/tally";
import { count as formatCount } from "@/ui/format";
import { Empty } from "./layout";
import { VStack } from "./stack";
import * as style from "./style";

interface ChecklistProps {
  label: string;
  entries: readonly Entry[];
  checked: ReadonlySet<string>;
  searchable: boolean;
  flip: (value: string) => void;
  find: (text: string) => void;
  count?: ((value: string) => number) | undefined;
  message?: string | undefined;
}

export function Checklist({
  label,
  entries,
  checked,
  searchable,
  flip,
  find,
  count,
  message,
}: ChecklistProps) {
  return (
    <>
      <input
        class={style.input}
        type="search"
        aria-label={`Find in ${label}`}
        placeholder="Find"
        hidden={!searchable}
        onInput={(event) => find(event.currentTarget.value.trim().toLowerCase())}
      />
      <VStack spacing="hair">
        {entries.length ? (
          entries.map((entry) => (
            <label
              key={entry.value}
              class="grid cursor-pointer grid-cols-[auto_minmax(0,1fr)_auto] items-center gap-item text-md text-ink-label"
            >
              <input
                class="m-0 accent-accent"
                type="checkbox"
                checked={checked.has(entry.value)}
                onChange={() => flip(entry.value)}
              />
              <span class="truncate">{entry.label}</span>
              {count ? (
                <span class="text-sm text-subtle tabular-nums">
                  {formatCount(count(entry.value))}
                </span>
              ) : null}
            </label>
          ))
        ) : (
          <Empty message={message} />
        )}
      </VStack>
    </>
  );
}
