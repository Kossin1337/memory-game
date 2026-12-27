import { useCallback, useEffect, useReducer } from "react";

import {
  DeckId,
  DifficultyId,
  MISMATCH_DELAY_MS,
  getDeck,
  getDifficulty,
  pairsFor,
} from "../game/config";
import { createCards } from "../game/deck";
import { gameReducer, initialGameState } from "../game/gameReducer";

export const useMemoryGame = () => {
  const [state, dispatch] = useReducer(gameReducer, initialGameState);
  const { picked } = state;

  const start = useCallback((difficultyId: DifficultyId, deckId: DeckId) => {
    const cards = createCards(
      getDeck(deckId).images,
      pairsFor(getDifficulty(difficultyId))
    );
    dispatch({ type: "start", difficultyId, deckId, cards });
  }, []);

  const flip = useCallback((id: string) => {
    dispatch({ type: "flip", id, now: Date.now() });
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
