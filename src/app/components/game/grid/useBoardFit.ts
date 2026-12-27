import { useLayoutEffect, useRef, useState } from "react";

import { IBoardFit, fitBoard } from "./fitBoard";

/*
 * Measures the element behind the returned ref. Done in script rather than
 * with container query units, which older iOS Safari does not have.
 */
export const useBoardFit = (rows: number, cols: number) => {
  const ref = useRef<HTMLDivElement>(null);
  const [fit, setFit] = useState<IBoardFit | null>(null);

  useLayoutEffect(() => {
    const element = ref.current;
    if (!element) return;

    const measure = () => {
      const { clientWidth, clientHeight } = element;
      const next = fitBoard(clientWidth, clientHeight, rows, cols);
      setFit((previous) =>
        previous &&
        previous.size === next.size &&
        previous.gap === next.gap &&
        previous.transposed === next.transposed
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
  }, [rows, cols]);

  return { ref, fit };
};
