import { RefObject, useEffect, useRef } from "react";

import { ISpellsState } from "../../../../game/casting";
import { EffectsId } from "../../../../game/config";
import { ICard } from "../../../../game/deck";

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
  /* the spells of the game and the cards they speak of */
  magic?: ISpellsState | null;
  cards?: ICard[];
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
  { matched, wrong, streak, finished, tint, magic, cards }: IBoardEvents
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
    if (!fresh.length) return;

    /* a pair that a spell found is struck by the spell, see below */
    const struck = !!cards && !!magic?.last?.found.includes(cards[fresh[0]].id);
    if (fresh.length === 2 && !struck) effects.current?.match(fresh, streak);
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

  /* a spell that has just been cast, not the ones before it */
  const casts = magic?.count ?? 0;
  const cast = useRef(casts);
  useEffect(() => {
    const fresh = casts > cast.current;
    cast.current = casts;
    const last = magic?.last;
    if (!fresh || !last || !cards) return;

    const position = (id: string) => cards.findIndex((card) => card.id === id);
    const found: number[][] = [];
    for (let i = 0; i + 1 < last.found.length; i += 2) {
      found.push([position(last.found[i]), position(last.found[i + 1])]);
    }
    effects.current?.spell(last.spell, last.tier, {
      target: last.target === null ? undefined : position(last.target),
      shown: last.shown.map(position),
      found,
    });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [casts]);

  const forgiven = magic?.forgiven ?? 0;
  const taken = useRef(forgiven);
  useEffect(() => {
    if (forgiven > taken.current && wrong.length === 2) {
      effects.current?.forgive(wrong);
    }
    taken.current = forgiven;
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [forgiven]);

  return canvas;
};
