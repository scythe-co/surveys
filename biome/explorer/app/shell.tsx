import "@/ui/theme/theme.css";
import type { ComponentChildren } from "preact";
import { useEffect, useLayoutEffect, useState } from "preact/hooks";
import { classes, tw } from "@/ui/tw";
import { HStack } from "@/ui/widgets/stack";
import * as style from "@/ui/widgets/style";

export interface Link {
  name: string;
  label: string;
}

const pageAt = <P extends Link>(pages: readonly [P, ...P[]]) =>
  pages.find((page) => `#${page.name}` === location.hash) ?? pages[0];

export function useRoute<P extends Link>(pages: readonly [P, ...P[]]): P {
  const [current, setCurrent] = useState(() => pageAt(pages));
  useEffect(() => {
    const moved = () => {
      setCurrent(pageAt(pages));
      window.scrollTo(0, 0);
    };
    window.addEventListener("hashchange", moved);
    return () => window.removeEventListener("hashchange", moved);
  }, [pages]);
  useLayoutEffect(() => {
    document.title = `${current.label} | Biome Survey`;
  }, [current]);
  return current;
}

export function Shell<P extends Link>({
  pages,
  current,
  children,
}: {
  pages: readonly P[];
  current: P;
  children: ComponentChildren;
}) {
  return (
    <div class="grid min-h-screen grid-rows-[auto_auto_1fr]">
      <HStack as="header" spacing="section" wrap="card" class={tw`bg-surface px-gutter py-card`}>
        <div class="min-w-0 flex-[1_1_260px]">
          <h1 class="text-lg font-semibold tracking-tight">Biome Survey</h1>
          <p class={style.subtle}>
            A Minecraft survey by{" "}
            <a
              class="font-medium text-link no-underline hover:underline focus-visible:underline"
              href="https://twitch.tv/pyroscythe"
              target="_blank"
              rel="noopener"
            >
              Pyroscythe
            </a>
          </p>
        </div>
        <nav class={style.tabs("md")} aria-label="Pages">
          {pages.map((page) => (
            <a
              key={page.name}
              class={classes(style.tab("md"), tw`max-narrow:px-item max-narrow:text-sm`)}
              href={`#${page.name}`}
              aria-current={page === current ? "page" : "false"}
            >
              {page.label}
            </a>
          ))}
        </nav>
      </HStack>
      {children}
    </div>
  );
}
