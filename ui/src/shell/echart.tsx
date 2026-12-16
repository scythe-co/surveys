import {
  BarChart,
  GraphChart,
  HeatmapChart,
  LineChart,
  SankeyChart,
  ScatterChart,
} from "echarts/charts";
import {
  AriaComponent,
  AxisPointerComponent,
  GraphicComponent,
  GridComponent,
  VisualMapContinuousComponent,
} from "echarts/components";
import { type ECharts, type EChartsCoreOption, init, use } from "echarts/core";
import { SVGRenderer } from "echarts/renderers";
import type { ComponentChild, RefObject } from "preact";
import { useLayoutEffect, useRef, useState } from "preact/hooks";
import { tw } from "@/ui/tw";
import { onResize } from "./resize";
import { hideTooltip, showTip } from "./tooltip";

use([
  BarChart,
  GraphChart,
  HeatmapChart,
  LineChart,
  SankeyChart,
  ScatterChart,
  AriaComponent,
  AxisPointerComponent,
  GraphicComponent,
  GridComponent,
  VisualMapContinuousComponent,
  SVGRenderer,
]);

export const MARGIN = { top: 10, right: 10, bottom: 22, left: 40 };

export interface Pointer {
  dataType?: string;
  data: { id?: string; source?: string; target?: string; value?: number };
  event?: { event: MouseEvent };
}

interface Drawing {
  height: number;
  option: EChartsCoreOption;
  minWidth?: number;
}

interface Handlers {
  tip?: (pointer: Pointer) => ComponentChild | undefined;
  track?: (at: number[]) => ComponentChild | undefined;
  hover?: {
    key: (pointer: Pointer) => string | undefined;
    patch: (key: string | undefined) => EChartsCoreOption;
  };
  click?: (pointer: Pointer) => void;
}

export const css = (name: string) =>
  getComputedStyle(document.documentElement).getPropertyValue(name).trim();

export const text = (fontSize: number) => ({
  color: css("--color-ink-label"),
  fontFamily: css("--font-sans"),
  fontSize,
  textBorderColor: css("--color-surface"),
  textBorderWidth: 3,
});

export const axes = () => ({
  label: { color: css("--color-subtle"), fontFamily: css("--font-sans"), fontSize: 11 },
  grid: { lineStyle: { color: css("--color-grid") } },
  line: { lineStyle: { color: css("--color-axis") } },
});

export const pixels = (width: number, height: number) => ({
  grid: { left: 0, right: 0, top: 0, bottom: 0 },
  xAxis: { type: "value", min: 0, max: width, show: false },
  yAxis: { type: "value", min: 0, max: height, inverse: true, show: false },
});

export const caption = (words: string, position: object) => ({
  type: "text",
  ...position,
  style: { text: words, fill: css("--color-muted"), font: `600 11px ${css("--font-sans")}` },
});

const pen = document.createElement("canvas").getContext("2d");

export function textWidth(words: string, size: number): number {
  if (!pen) return 7 * words.length;
  pen.font = `${size}px ${css("--font-sans")}`;
  return pen.measureText(words).width;
}

interface Connected {
  instance: ECharts;
  reset: () => void;
}

function connect(host: HTMLElement, current: () => Handlers): Connected {
  const instance = init(host, undefined, { renderer: "svg" });
  let hovered: string | undefined;
  const patch = (option: EChartsCoreOption) => instance.setOption(option);
  instance.on("mousemove", (params) => {
    const pointer = params as unknown as Pointer;
    if (!pointer.event || pointer.data === undefined) return;
    const handlers = current();
    const tip = handlers.tip?.(pointer);
    if (tip) showTip(pointer.event.event, tip);
    const key = handlers.hover?.key(pointer);
    if (handlers.hover && key !== undefined && key !== hovered) {
      hovered = key;
      patch(handlers.hover.patch(key));
    }
  });
  instance.on("mouseout", () => {
    hideTooltip();
    const { hover } = current();
    if (!hover || hovered === undefined) return;
    hovered = undefined;
    patch(hover.patch(undefined));
  });
  instance.on("click", (params) => {
    const pointer = params as unknown as Pointer;
    if (pointer.data !== undefined) current().click?.(pointer);
  });
  instance.getZr().on("globalout", hideTooltip);
  instance.getZr().on("mousemove", (event) => {
    const { track } = current();
    if (!track) return;
    const at = [event.offsetX, event.offsetY];
    if (!instance.containPixel({ gridIndex: 0 }, at)) return hideTooltip();
    const tip = track(instance.convertFromPixel({ gridIndex: 0 }, at) as number[]);
    if (tip) showTip(event.event as MouseEvent, tip);
  });
  return {
    instance,
    reset: () => {
      hovered = undefined;
    },
  };
}

function plot(host: HTMLElement, drawing: Drawing, { instance, reset }: Connected) {
  if (drawing.minWidth !== undefined) host.style.minWidth = `${drawing.minWidth}px`;
  host.style.height = `${drawing.height}px`;
  reset();
  instance.resize();
  instance.setOption(
    {
      aria: { enabled: true },
      animationDuration: 300,
      animationDurationUpdate: 300,
      ...drawing.option,
    },
    { replaceMerge: ["series"] },
  );
}

export const PLOT = tw`w-full overflow-hidden contain-inline-size`;

export function useWidth(): [RefObject<HTMLDivElement | null>, number] {
  const host = useRef<HTMLDivElement>(null);
  const [width, setWidth] = useState(0);
  useLayoutEffect(() => (host.current ? onResize(host.current, setWidth) : undefined), []);
  return [host, width];
}

export function useKeyed<Key, Value>(key: Key, compute: () => Value): Value {
  const kept = useRef<{ key: Key; value: Value } | undefined>(undefined);
  if (kept.current === undefined || kept.current.key !== key)
    kept.current = { key, value: compute() };
  return kept.current.value;
}

export function useEChart(
  host: RefObject<HTMLDivElement | null>,
  drawing: Drawing | undefined,
  handlers: Handlers,
): void {
  const latest = useRef(handlers);
  latest.current = handlers;
  const connected = useRef<Connected | undefined>(undefined);

  useLayoutEffect(() => {
    const element = host.current;
    if (!element || !drawing) return;
    const current =
      connected.current?.instance.getDom() === element
        ? connected.current
        : connect(element, () => latest.current);
    if (current !== connected.current) connected.current?.instance.dispose();
    connected.current = current;
    plot(element, drawing, current);
  });

  useLayoutEffect(() => () => connected.current?.instance.dispose(), []);
}
