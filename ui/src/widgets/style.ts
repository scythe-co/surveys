import { tw } from "@/ui/tw";

export type ButtonVariant = "neutral" | "ghost";
export type TabSize = "sm" | "md";

const buttonVariants = {
  neutral: tw`border-control-border bg-surface text-ink-title hover:border-control-hover`,
  ghost: tw`border-transparent bg-transparent text-subtle hover:text-red-border`,
} satisfies Record<ButtonVariant, string>;

export const button = (variant: ButtonVariant) =>
  tw`inline-flex h-control cursor-pointer appearance-none items-center justify-center gap-item rounded-md border px-control-x text-sm leading-snug font-bold tracking-wide whitespace-nowrap uppercase no-underline transition-[background-color,border-color,box-shadow,color] active:translate-y-px ${buttonVariants[variant]}`;

const control = tw`w-full min-w-0 rounded-md border border-control-border bg-surface text-md font-medium text-ink-title transition-[border-color,box-shadow] hover:border-control-hover focus-visible:border-focus focus-visible:shadow-focus focus-visible:outline-none`;

export const input = tw`${control} h-control px-control-x placeholder:text-subtle`;

export const select = tw`${control} h-control cursor-pointer appearance-none select-chevron pl-control-x`;

const tabStrips = {
  sm: tw`h-compact`,
  md: tw`h-control`,
} satisfies Record<TabSize, string>;

export const tabs = (size: TabSize) =>
  tw`inline-flex rounded-lg border border-pill-border bg-pill p-hair inert:opacity-40 ${tabStrips[size]}`;

const tabSizes = {
  sm: tw`px-control-x text-xs font-bold tracking-wider`,
  md: tw`px-control-x text-md font-semibold tracking-wide`,
} satisfies Record<TabSize, string>;

export const tab = (size: TabSize) =>
  tw`inline-flex cursor-pointer appearance-none items-center rounded-md border-0 bg-transparent whitespace-nowrap text-ink-secondary uppercase no-underline transition-[background-color,color,box-shadow] hover:text-ink-title aria-pressed:bg-surface aria-pressed:text-ink-strong aria-pressed:shadow-control aria-[current=page]:bg-surface aria-[current=page]:text-ink-strong aria-[current=page]:shadow-control ${tabSizes[size]}`;

export const grid = tw`grid grid-cols-[repeat(auto-fit,minmax(min(var(--grid-min,380px),100%),1fr))] gap-gutter`;

export const sections = tw`grid gap-gutter`;

export const label = tw`text-xs font-bold tracking-wider text-muted uppercase`;

export const subtle = tw`text-md text-subtle`;

export const barRow = tw`grid grid-cols-[min(11rem,38%)_1fr_auto] items-center gap-cluster text-md`;

export const value = tw`min-w-[3.5em] text-right font-medium tabular-nums`;

export const empty = tw`py-line text-md text-subtle`;

export const problem = tw`text-sm text-red-fg empty:hidden`;

export const SEARCHABLE = 12;
