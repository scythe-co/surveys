import type { ComponentChild } from "preact";
import { useLayoutEffect, useRef, useState } from "preact/hooks";
import { tw } from "@/ui/tw";
import { HStack, VStack } from "@/ui/widgets/stack";
import { onResize } from "./resize";

interface Brick {
  key: string;
  node: ComponentChild;
}

interface MasonryProps {
  bricks: readonly Brick[];
  column: number;
  space: number;
}

interface Layout {
  keys: string;
  count: number;
  columns: readonly number[];
}

export function Masonry({ bricks, column, space }: MasonryProps) {
  const host = useRef<HTMLElement>(null);
  const [width, setWidth] = useState(0);
  const [layout, setLayout] = useState<Layout>();
  const count = Math.max(1, Math.floor((width + space) / (column + space)));
  const keys = bricks.map((brick) => brick.key).join("\n");
  const placed = layout?.keys === keys && layout.count === count ? layout.columns : undefined;

  useLayoutEffect(() => {
    if (!host.current) return;
    setWidth(Math.round(host.current.clientWidth));
    return onResize(host.current, setWidth);
  }, []);

  useLayoutEffect(() => {
    if (placed || !host.current || !width) return;
    const measured = new Map(
      [...host.current.querySelectorAll<HTMLElement>("[data-brick]")].map((element) => [
        element.dataset["brick"],
        element.offsetHeight,
      ]),
    );
    const totals = Array.from({ length: count }, () => 0);
    const columns = bricks.map((brick) => {
      const shortest = totals.indexOf(Math.min(...totals));
      totals[shortest] = (totals[shortest] ?? 0) + (measured.get(brick.key) ?? 0) + space;
      return shortest;
    });
    setLayout({ keys, count, columns });
  });

  const columns = placed ?? bricks.map((_, i) => i % count);
  const slots = Array.from({ length: count }, (_, slot) => slot);
  return (
    <HStack ref={host} alignment="topLeft" spacing="cluster">
      {slots.map((slot) => (
        <VStack key={slot} spacing="cluster" class={tw`min-w-0 flex-1`}>
          {bricks
            .filter((_, i) => columns[i] === slot)
            .map((brick) => (
              <div key={brick.key} data-brick={brick.key}>
                {brick.node}
              </div>
            ))}
        </VStack>
      ))}
    </HStack>
  );
}
