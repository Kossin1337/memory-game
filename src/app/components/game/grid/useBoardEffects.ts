import { RefObject, useEffect, useRef } from "react";

import { EffectsId } from "../../../../game/config";

import { BoardEffects, createBoardEffects } from "./boardEffects";

interface IBoardEvents {
  /* positions of the matched cards */
  matched: number[];
  /* positions of the two face up cards that do not match, or none */
  wrong: number[];
  /* matches in a row */
  streak: number;
  /* true once every card is matched */
  finished: boolean;
  /* changes when the board is drawn in another colour */
  tint?: string;
}

/*
 * Runs the board effects on the wrapper and tells them what happens in the
 * game. The returned ref is for the canvas they draw on. The level is "off"
 * too when the device asks for less motion, see Grid.
 */
export const useBoardEffects = (
  wrapper: RefObject<HTMLElement>,
  level: EffectsId,
  ready: boolean,
  { matched, wrong, streak, finished, tint }: IBoardEvents
) => {
  const canvas = useRef<HTMLCanvasElement>(null);
  const effects = useRef<BoardEffects | null>(null);
  const known = useRef<number[] | null>(null);

  useEffect(() => {
    if (level === "off" || !ready) return;
    if (!wrapper.current || !canvas.current) return;

    const created = createBoardEffects(wrapper.current, canvas.current, level);
    effects.current = created;
    return () => {
      created?.destroy();
      effects.current = null;
    };
  }, [wrapper, level, ready]);

  /* only the pair that has just been matched, not the ones already there */
  const matchedKey = matched.join();
  useEffect(() => {
    const before = known.current;
    known.current = matched;
    if (!before) return;

    const fresh = matched.filter((position) => !before.includes(position));
    if (fresh.length !== 2) return;

    effects.current?.match(fresh, streak);
    if (finished) effects.current?.win();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [matchedKey]);

  const wrongKey = wrong.join();
  useEffect(() => {
    if (wrong.length === 2) effects.current?.mismatch(wrong);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [wrongKey]);

  useEffect(() => {
    effects.current?.refresh();
  }, [tint]);

  return canvas;
};
