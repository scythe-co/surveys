import { type ComponentChild, render } from "preact";
import { tw } from "@/ui/tw";

const GAP = 14;
const EDGE = 8;

let tip: HTMLDivElement | undefined;

function element(): HTMLDivElement {
  if (!tip) {
    tip = document.createElement("div");
    tip.className = tw`pointer-events-none fixed z-30 max-w-[260px] rounded-md bg-tip px-cluster py-item text-md leading-tight text-tip-ink shadow-tip [&_b]:font-semibold [&_small]:text-sm [&_small]:text-tip-muted`;
    tip.setAttribute("role", "tooltip");
    document.body.append(tip);
  }
  return tip;
}

export function hideTooltip(): void {
  if (tip) tip.hidden = true;
}

export function showTip(event: MouseEvent, content: ComponentChild): void {
  const box = element();
  render(content, box);
  box.hidden = false;
  const left = Math.min(event.clientX + GAP, window.innerWidth - box.offsetWidth - EDGE);
  const top = Math.min(event.clientY + GAP, window.innerHeight - box.offsetHeight - EDGE);
  box.style.left = `${Math.max(EDGE, left)}px`;
  box.style.top = `${Math.max(EDGE, top)}px`;
}

export function tooltip(content: () => ComponentChild) {
  return {
    move: (event: MouseEvent) => showTip(event, content()),
    leave: hideTooltip,
  };
}
