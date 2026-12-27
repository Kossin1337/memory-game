import { useEffect, useRef, useState } from "react";

import { countBetween } from "../../../game/compact";

const COUNT_MS = 650;

/*
 * A number that runs to its new value instead of jumping there. It only runs
 * while animate is true, and never to the first value it gets then: a balance
 * read from storage is simply there.
 */
export const useCount = (value: number, animate: boolean): number => {
  const [shown, setShown] = useState(value);
  const last = useRef(value);
  const armed = useRef(false);

  useEffect(() => {
    if (!animate || !armed.current || last.current === value) {
      armed.current = animate;
      last.current = value;
      setShown(value);
      return;
    }

    const from = last.current;
    const began = performance.now();
    let frame = 0;
    const step = (now: number) => {
      const progress = (now - began) / COUNT_MS;
      last.current = countBetween(from, value, progress);
      setShown(last.current);
      if (progress < 1) frame = requestAnimationFrame(step);
    };
    frame = requestAnimationFrame(step);
    return () => cancelAnimationFrame(frame);
  }, [value, animate]);

  return animate && armed.current ? shown : value;
};
