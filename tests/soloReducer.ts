import { DeckId, DifficultyId } from "../src/game/config";
import { ICard } from "../src/game/deck";

/*
 * The reducer as it was before there were players. Kept to prove that a game
 * played alone still goes exactly as it did, see players.test.ts.
 */

export interface ISoloState {
  /* changes on every new game, 0 means nothing has been dealt yet */
  gameId: number;
  difficultyId: DifficultyId;
  deckId: DeckId;
  cards: ICard[];
  /* ids of the face up cards that are not matched (yet) */
  picked: string[];
  turns: number;
  /* matches in a row, a miss starts it again */
  streak: number;
  /* the longest streak of this game, and the turns that did not match */
  bestStreak: number;
  misses: number;
  /* set when the board was dealt from a seed and not at random */
  seed: string | null;
  /* moved forward after a pause, so finishedAt - startedAt is time played */
  startedAt: number | null;
  finishedAt: number | null;
  /* set while the clock is stopped because the game is not on screen */
  pausedAt: number | null;
}

export type SoloAction =
  | {
      type: "start";
      difficultyId: DifficultyId;
      deckId: DeckId;
      cards: ICard[];
      seed?: string;
    }
  | { type: "flip"; id: string; now: number }
  | { type: "pause"; now: number }
  | { type: "resume"; now: number }
  | { type: "hideMismatch" };

export const initialSoloState: ISoloState = {
  gameId: 0,
  difficultyId: "easy",
  deckId: "ghosts",
  cards: [],
  picked: [],
  turns: 0,
  streak: 0,
  bestStreak: 0,
  misses: 0,
  seed: null,
  startedAt: null,
  finishedAt: null,
  pausedAt: null,
};

/* shifts the start by the length of the pause */
const resume = (state: ISoloState, now: number): ISoloState => {
  if (state.pausedAt === null || state.startedAt === null) return state;
  return {
    ...state,
    startedAt: state.startedAt + Math.max(0, now - state.pausedAt),
    pausedAt: null,
  };
};

export const soloReducer = (
  state: ISoloState,
  action: SoloAction
): ISoloState => {
  switch (action.type) {
    case "start":
      return {
        ...initialSoloState,
        gameId: state.gameId + 1,
        difficultyId: action.difficultyId,
        deckId: action.deckId,
        cards: action.cards,
        seed: action.seed ?? null,
      };

    case "pause": {
      const running = state.startedAt !== null && state.finishedAt === null;
      return running && state.pausedAt === null
        ? { ...state, pausedAt: action.now }
        : state;
    }

    case "resume":
      return resume(state, action.now);

    case "flip": {
      const card = state.cards.find(({ id }) => id === action.id);
      if (!card || card.matched || state.picked.includes(card.id)) return state;

      /* a card can only be picked on a visible board */
      const current = resume(state, action.now);

      /* picking a third card hides the previous mismatch right away */
      const picked = current.picked.length === 2 ? [] : current.picked;
      const startedAt = current.startedAt ?? action.now;

      const first = current.cards.find(({ id }) => id === picked[0]);
      if (!first) return { ...current, picked: [card.id], startedAt };

      const turns = current.turns + 1;
      if (first.src !== card.src) {
        return {
          ...current,
          picked: [first.id, card.id],
          turns,
          streak: 0,
          misses: current.misses + 1,
          startedAt,
        };
      }

      const cards = current.cards.map((c) =>
        c.id === first.id || c.id === card.id ? { ...c, matched: true } : c
      );
      return {
        ...current,
        cards,
        picked: [],
        turns,
        streak: current.streak + 1,
        bestStreak: Math.max(current.bestStreak, current.streak + 1),
        startedAt,
        finishedAt: cards.every((c) => c.matched) ? action.now : null,
      };
    }

    case "hideMismatch":
      return state.picked.length === 2 ? { ...state, picked: [] } : state;
  }
};
