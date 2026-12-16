import type { ComponentChild } from "preact";
import { classes, tw } from "@/ui/tw";

interface Hover {
  move: (event: MouseEvent) => void;
  leave: () => void;
}

export function SideBar({
  share,
  colour,
  tip,
  outlined = false,
}: {
  share: number;
  colour: string | undefined;
  tip?: Hover;
  outlined?: boolean;
}) {
  return (
    <span
      class={classes(tw`h-full min-w-px`, outlined && tw`shadow-outline`)}
      style={{ width: `${100 * share}%`, background: colour ?? "var(--color-accent)" }}
      onPointerMove={tip?.move}
      onPointerLeave={tip?.leave}
    />
  );
}

export function Sides({ left, right }: { left: ComponentChild; right: ComponentChild }) {
  return (
    <>
      <span class="flex h-4 justify-end border-r border-marker">{left}</span>
      <span class="flex h-4">{right}</span>
    </>
  );
}
