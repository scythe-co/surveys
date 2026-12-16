import type { RefObject } from "preact";
import { useEffect, useRef } from "preact/hooks";

export function useDismiss(
  box: RefObject<HTMLElement | null>,
  open: boolean,
  close: () => void,
): void {
  const latest = useRef(close);
  latest.current = close;
  useEffect(() => {
    if (!open) return;
    const controller = new AbortController();
    const options = { signal: controller.signal };
    document.addEventListener(
      "pointerdown",
      (event) => {
        if (!(event.target instanceof Node && box.current?.contains(event.target)))
          latest.current();
      },
      options,
    );
    document.addEventListener(
      "keydown",
      (event) => {
        if (event.key === "Escape") latest.current();
      },
      options,
    );
    return () => controller.abort();
  }, [box, open]);
}
