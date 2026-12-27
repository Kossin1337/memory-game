import { useLayoutEffect, useRef, useState } from "react";

import { IBoardFit, fitBoard } from "./fitBoard";

const COARSE = "(pointer: coarse)";

/*
 * Measures the element behind the returned ref. Done in script rather than
 * with container query units, which older iOS Safari does not have. With a
 * touchSize the board may scroll under a finger instead of shrinking its cards
 * below that, see fitBoard: a mouse hits small cards, so there it always fits.
 */
export const useBoardFit = (rows: number, cols: number, touchSize = 0) => {
  const ref = useRef<HTMLDivElement>(null);
  const [fit, setFit] = useState<IBoardFit | null>(null);

  useLayoutEffect(() => {
    const element = ref.current;
    if (!element) return;

    const measure = () => {
      const { clientWidth, clientHeight } = element;
      const finger =
        touchSize > 0 && !!window.matchMedia?.(COARSE).matches ? touchSize : 0;
      const next = fitBoard(clientWidth, clientHeight, rows, cols, finger);
      setFit((previous) =>
        previous &&
        previous.size === next.size &&
        previous.gap === next.gap &&
        previous.transposed === next.transposed &&
        previous.scroll === next.scroll
          ? previous
          : next
      );
    };
    measure();

    if (typeof ResizeObserver === "undefined") {
      window.addEventListener("resize", measure);
      return () => window.removeEventListener("resize", measure);
    }
    const observer = new ResizeObserver(measure);
    observer.observe(element);
    return () => observer.disconnect();
  }, [rows, cols, touchSize]);

  return { ref, fit };
};
