import * as v from "valibot";
import type { Filter } from "@/ui/filter/filter";

const PARAMETER = "group";

const filterSchema = v.array(
  v.array(
    v.object({
      field: v.string(),
      op: v.string(),
      value: v.exactOptional(v.union([v.string(), v.array(v.string()), v.null()])),
    }),
  ),
);

function parsed(text: string | null): Filter | undefined {
  if (!text) return undefined;
  try {
    const value: unknown = JSON.parse(text);
    return v.is(filterSchema, value) ? value : undefined;
  } catch {
    return undefined;
  }
}

export function loadFilter(key: string): Filter {
  const fromUrl = parsed(new URLSearchParams(location.search).get(PARAMETER));
  if (fromUrl) return fromUrl;
  try {
    return parsed(localStorage.getItem(key)) ?? [];
  } catch {
    return [];
  }
}

export function saveFilter(key: string, filter: Filter): void {
  const url = new URL(location.href);
  if (filter.length) url.searchParams.set(PARAMETER, JSON.stringify(filter));
  else url.searchParams.delete(PARAMETER);
  history.replaceState(history.state, "", url);
  try {
    localStorage.setItem(key, JSON.stringify(filter));
  } catch {
    return;
  }
}
