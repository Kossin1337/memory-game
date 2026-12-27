import { DeckId, DifficultyId } from "./config";
import { ICard } from "./deck";

export interface IGameState {
  /* changes on every new game, 0 means nothing has been dealt yet */
  gameId: number;
  difficultyId: DifficultyId;
  deckId: DeckId;
  cards: ICard[];
  /* ids of the face up cards that are not matched (yet) */
  picked: string[];
  turns: number;
  startedAt: number | null;
  finishedAt: number | null;
}

export type GameAction =
  | {
      type: "start";
      difficultyId: DifficultyId;
      deckId: DeckId;
      cards: ICard[];
    }
  | { type: "flip"; id: string; now: number }
  | { type: "hideMismatch" };

export const initialGameState: IGameState = {
  gameId: 0,
  difficultyId: "easy",
  deckId: "ghosts",
  cards: [],
  picked: [],
  turns: 0,
  startedAt: null,
  finishedAt: null,
};

export const gameReducer = (
  state: IGameState,
  action: GameAction
): IGameState => {
  switch (action.type) {
    case "start":
      return {
        ...initialGameState,
        gameId: state.gameId + 1,
        difficultyId: action.difficultyId,
        deckId: action.deckId,
        cards: action.cards,
      };

    case "flip": {
      const card = state.cards.find(({ id }) => id === action.id);
      if (!card || card.matched || state.picked.includes(card.id)) return state;

      /* picking a third card hides the previous mismatch right away */
      const picked = state.picked.length === 2 ? [] : state.picked;
      const startedAt = state.startedAt ?? action.now;

      const first = state.cards.find(({ id }) => id === picked[0]);
      if (!first) return { ...state, picked: [card.id], startedAt };

      const turns = state.turns + 1;
      if (first.src !== card.src) {
        return { ...state, picked: [first.id, card.id], turns, startedAt };
      }

      const cards = state.cards.map((c) =>
        c.id === first.id || c.id === card.id ? { ...c, matched: true } : c
      );
      return {
        ...state,
        cards,
        picked: [],
        turns,
        startedAt,
        finishedAt: cards.every((c) => c.matched) ? action.now : null,
      };
    }

    case "hideMismatch":
      return state.picked.length === 2 ? { ...state, picked: [] } : state;
  }
};
