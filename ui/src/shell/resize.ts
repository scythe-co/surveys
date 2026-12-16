export function onResize(element: Element, draw: (width: number) => void): () => void {
  let width = 0;
  const observer = new ResizeObserver(([entry]) => {
    const next = Math.round(entry?.contentRect.width ?? 0);
    if (!next || next === width) return;
    width = next;
    draw(width);
  });
  observer.observe(element);
  return () => observer.disconnect();
}
