import { useCallback, useEffect, useReducer } from "react";

import { DeckId, DifficultyId, MISMATCH_DELAY_MS } from "../game/config";
import { dealBoard, seededRandom } from "../game/deck";
import { gameReducer, initialGameState } from "../game/gameReducer";
import { IPlayer, SHARED_MISMATCH_DELAY_MS } from "../game/players";
import { SpellId } from "../game/spells";

import { useSpellTiers } from "./useSpellTiers";

export const useMemoryGame = () => {
  const [state, dispatch] = useReducer(gameReducer, initialGameState);
  const { picked } = state;
  const { tierOf, owns } = useSpellTiers();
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
      const cards = dealBoard(
        difficultyId,
        deckId,
        seed === undefined ? Math.random : seededRandom(seed)
      );
      dispatch({ type: "start", difficultyId, deckId, cards, seed, players });
    },
    []
  );

  const flip = useCallback((id: string) => {
    dispatch({ type: "flip", id, now: Date.now() });
  }, []);

  /* a spell this player owns, as far as they have grown it */
  const cast = useCallback(
    (spell: SpellId, target?: string) => {
      if (!owns(spell)) return;
      dispatch({
        type: "cast",
        spell,
        tier: tierOf(spell),
        target,
        now: Date.now(),
        roll: Math.random(),
      });
    },
    [owns, tierOf]
  );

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

  /*
   * What a spell shows turns back when its time is up. While the page is
   * hidden the time stands still (heldAt), and a new game has nothing shown.
   */
  const reveal = state.spells?.reveal ?? null;
  const echo = state.spells?.echo ?? null;
  const held = (state.spells?.heldAt ?? null) !== null;
  useEffect(() => {
    if (!reveal || held) return;
    const timeout = setTimeout(
      () => dispatch({ type: "endReveal", now: Date.now() }),
      Math.max(0, reveal.until - Date.now())
    );
    return () => clearTimeout(timeout);
  }, [reveal, held]);

  useEffect(() => {
    if (!echo || held) return;
    const timeout = setTimeout(
      () => dispatch({ type: "endEcho" }),
      Math.max(0, echo.until - Date.now())
    );
    return () => clearTimeout(timeout);
  }, [echo, held]);

  return { ...state, start, flip, setPlayers, cast };
};
