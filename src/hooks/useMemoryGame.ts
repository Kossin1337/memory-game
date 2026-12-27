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
import { IPlayer, SHARED_MISMATCH_DELAY_MS } from "../game/players";

export const useMemoryGame = () => {
  const [state, dispatch] = useReducer(gameReducer, initialGameState);
  const { picked } = state;
  const shared = state.players.length > 1;

  /* with a seed the board is the same for everyone who deals from it */
  const start = useCallback(
    (
      difficultyId: DifficultyId,
      deckId: DeckId,
      seed?: string,
      /* more than one for a game that is passed around */
      players?: IPlayer[]
    ) => {
      const cards = createCards(
        getDeck(deckId).images,
        pairsFor(getDifficulty(difficultyId)),
        seed === undefined ? Math.random : seededRandom(seed)
      );
      dispatch({ type: "start", difficultyId, deckId, cards, seed, players });
    },
    []
  );

  const flip = useCallback((id: string) => {
    dispatch({ type: "flip", id, now: Date.now() });
  }, []);

  /* new names or colours in the middle of a game */
  const setPlayers = useCallback((players: IPlayer[]) => {
    dispatch({ type: "players", players });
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
      shared ? SHARED_MISMATCH_DELAY_MS : MISMATCH_DELAY_MS
    );
    return () => clearTimeout(timeout);
  }, [picked, shared]);

  return { ...state, start, flip, setPlayers };
};
