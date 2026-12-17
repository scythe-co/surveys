export function percent(share: number): string {
  return `${(100 * share).toFixed(share > 0 && share < 0.1 ? 1 : 0)}%`;
}

export function count(n: number): string {
  return n.toLocaleString();
}

export function liftTone(value: number | null): "green" | "yellow" | "neutral" {
  if (value === null) return "neutral";
  if (value >= 1.25) return "green";
  return value <= 0.8 ? "yellow" : "neutral";
}

export function lift(value: number | null): string {
  return value === null ? "–" : `${value.toFixed(1)}×`;
}

export function tick(share: number): string {
  return `${Number((100 * share).toFixed(1))}%`;
}
