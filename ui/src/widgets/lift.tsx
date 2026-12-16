import { liftTone } from "@/ui/format";

function Arrow({ value }: { value: number | null }) {
  const tone = liftTone(value);
  if (!value || tone === "neutral") return null;
  return tone === "green" ? (
    <span class="text-green-fg">▲ {value.toFixed(1)}×</span>
  ) : (
    <span class="text-yellow-fg">▼ {(1 / value).toFixed(1)}×</span>
  );
}

export function LiftMark({ value }: { value: number | null }) {
  return (
    <span class="inline-block w-[4em] text-left font-medium tabular-nums">
      <Arrow value={value} />
    </span>
  );
}
