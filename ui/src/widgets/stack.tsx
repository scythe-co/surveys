import { type HTMLAttributes, h, type JSX, type Ref } from "preact";
import { classes, tw } from "@/ui/tw";

type Space = "none" | "hair" | "line" | "item" | "cluster" | "card" | "section" | "gutter";

type Alignment =
  | "top"
  | "topLeft"
  | "topRight"
  | "left"
  | "center"
  | "right"
  | "bottom"
  | "bottomLeft"
  | "bottomRight"
  | "edge"
  | "stretch";

type Direction = "row" | "column";

const gaps = {
  none: "",
  hair: tw`gap-hair`,
  line: tw`gap-line`,
  item: tw`gap-item`,
  cluster: tw`gap-cluster`,
  card: tw`gap-card`,
  section: tw`gap-section`,
  gutter: tw`gap-gutter`,
} satisfies Record<Space, string>;

const columnGaps = {
  none: "",
  hair: tw`gap-x-hair`,
  line: tw`gap-x-line`,
  item: tw`gap-x-item`,
  cluster: tw`gap-x-cluster`,
  card: tw`gap-x-card`,
  section: tw`gap-x-section`,
  gutter: tw`gap-x-gutter`,
} satisfies Record<Space, string>;

const rowGaps = {
  none: "",
  hair: tw`gap-y-hair`,
  line: tw`gap-y-line`,
  item: tw`gap-y-item`,
  cluster: tw`gap-y-cluster`,
  card: tw`gap-y-card`,
  section: tw`gap-y-section`,
  gutter: tw`gap-y-gutter`,
} satisfies Record<Space, string>;

const alignments = {
  row: {
    top: tw`items-start justify-center`,
    topLeft: tw`items-start justify-start`,
    topRight: tw`items-start justify-end`,
    left: tw`items-center justify-start`,
    center: tw`items-center justify-center`,
    right: tw`items-center justify-end`,
    bottom: tw`items-end justify-center`,
    bottomLeft: tw`items-end justify-start`,
    bottomRight: tw`items-end justify-end`,
    edge: tw`items-center justify-between`,
    stretch: tw`items-stretch justify-start`,
  },
  column: {
    top: tw`items-center justify-start`,
    topLeft: tw`items-start justify-start`,
    topRight: tw`items-end justify-start`,
    left: tw`items-start justify-center`,
    center: tw`items-center justify-center`,
    right: tw`items-end justify-center`,
    bottom: tw`items-center justify-end`,
    bottomLeft: tw`items-start justify-end`,
    bottomRight: tw`items-end justify-end`,
    edge: tw`items-center justify-between`,
    stretch: tw`items-stretch justify-start`,
  },
} satisfies Record<Direction, Record<Alignment, string>>;

interface StackProps extends Omit<HTMLAttributes<HTMLElement>, "class" | "className" | "wrap"> {
  as?: keyof JSX.IntrinsicElements;
  spacing?: Space;
  alignment?: Alignment;
  wrap?: boolean | Space;
  class?: string;
  ref?: Ref<HTMLElement>;
}

const gapsFor = (spacing: Space, wrap: boolean | Space) =>
  typeof wrap === "string" ? classes(columnGaps[spacing], rowGaps[wrap]) : gaps[spacing];

const stack = (
  direction: Direction,
  alignment: Alignment,
  { as = "div", spacing = "item", wrap = false, class: extra, children, ...rest }: StackProps,
) =>
  h(
    as,
    {
      ...rest,
      class: classes(
        tw`flex`,
        direction === "column" && tw`flex-col`,
        wrap !== false && tw`flex-wrap`,
        gapsFor(spacing, wrap),
        alignments[direction][alignment],
        extra,
      ),
    },
    children,
  );

export const HStack = ({ alignment = "left", ...props }: StackProps) =>
  stack("row", alignment, props);

export const VStack = ({ alignment = "stretch", ...props }: StackProps) =>
  stack("column", alignment, props);

export const Spacer = () => <div class={tw`flex-1`} />;
