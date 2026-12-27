import { useCallback, useEffect, useReducer } from "react";

import {
  DeckId,
  DifficultyId,
  MISMATCH_DELAY_MS,
  getDeck,
  getDifficulty,
  pairsFor,
} from "../game/config";
import { createCards, seededRandom } from "../game/deck";
import { gameReducer, initialGameState } from "../game/gameReducer";

export const useMemoryGame = () => {
  const [state, dispatch] = useReducer(gameReducer, initialGameState);
  const { picked } = state;

  /* with a seed the board is the same for everyone who deals from it */
  const start = useCallback(
    (difficultyId: DifficultyId, deckId: DeckId, seed?: string) => {
      const cards = createCards(
        getDeck(deckId).images,
        pairsFor(getDifficulty(difficultyId)),
        seed === undefined ? Math.random : seededRandom(seed)
      );
      dispatch({ type: "start", difficultyId, deckId, cards, seed });
    },
    []
  );

  const flip = useCallback((id: string) => {
    dispatch({ type: "flip", id, now: Date.now() });
  }, []);

  /* the clock only runs while the page is visible (app switch, locked phone) */
  useEffect(() => {
    const sync = () =>
      dispatch({
        type: document.visibilityState === "hidden" ? "pause" : "resume",
        now: Date.now(),
      });
    document.addEventListener("visibilitychange", sync);
    return () => document.removeEventListener("visibilitychange", sync);
  }, []);

  /* the cleanup cancels the timeout when a new game starts */
  useEffect(() => {
    if (picked.length !== 2) return;
    const timeout = setTimeout(
      () => dispatch({ type: "hideMismatch" }),
      MISMATCH_DELAY_MS
    );
    return () => clearTimeout(timeout);
  }, [picked]);

  return { ...state, start, flip };
};
