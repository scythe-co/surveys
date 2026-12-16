import type { ComponentChildren } from "preact";
import { classes, tw } from "@/ui/tw";
import { HStack, Spacer, VStack } from "./stack";
import * as style from "./style";

interface CardProps {
  title: ComponentChildren;
  subtitle?: ComponentChildren;
  actions?: ComponentChildren;
  wide?: boolean;
  children: ComponentChildren;
}

export function Card({ title, subtitle, actions, wide = false, children }: CardProps) {
  return (
    <VStack
      as="article"
      class={classes(
        tw`min-w-0 rounded-lg border border-border bg-surface p-card`,
        wide && tw`col-span-full`,
      )}
    >
      <HStack as="header" alignment="topLeft" spacing="cluster" wrap="line">
        <VStack spacing="hair" class={tw`min-w-0`}>
          {typeof title === "string" ? (
            <h2 class="text-base font-semibold text-ink-title">{title}</h2>
          ) : (
            title
          )}
          {subtitle ? <p class={style.subtle}>{subtitle}</p> : null}
        </VStack>
        {actions ? (
          <>
            <Spacer />
            <HStack wrap>{actions}</HStack>
          </>
        ) : null}
      </HStack>
      {children}
    </VStack>
  );
}
