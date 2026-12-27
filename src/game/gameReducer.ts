import {
  ICastAction,
  ISpellsState,
  afterHide,
  afterMatch,
  afterMiss,
  castSpell,
  hold,
  isWarded,
  refusal,
  release,
  startSpells,
} from "./casting";
import { DeckId, DifficultyId, getDifficulty } from "./config";
import { ICard } from "./deck";
import { IPlayer, MAX_PLAYERS, SOLO_PLAYERS } from "./players";

export interface IGameState {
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
  /* who plays, in turn order: a game played alone has one player */
  players: IPlayer[];
  /* the seat (index into players) whose turn it is */
  current: number;
  /* per seat: pairs found, turns taken and the most matches in a row */
  scores: number[];
  playerTurns: number[];
  playerStreaks: number[];
  /* the seat that found a matched card, by card id */
  owners: Record<string, number>;
  /* seats that have left a room, the turn passes over them */
  away: number[];
  /* mana, wards and what spells show: only on a board with spells */
  spells: ISpellsState | null;
}

export type GameAction =
  | {
      type: "start";
      difficultyId: DifficultyId;
      deckId: DeckId;
      cards: ICard[];
      seed?: string;
      /* left out for a game played alone */
      players?: IPlayer[];
    }
  /* with a player the card is only turned when it is that seat's turn */
  | { type: "flip"; id: string; now: number; player?: number }
  /* new names or colours for the same seats */
  | { type: "players"; players: IPlayer[] }
  | { type: "away"; player: number; away: boolean }
  | { type: "pause"; now: number }
  | { type: "resume"; now: number }
  | { type: "hideMismatch" }
  | ICastAction
  /* the cards a spell has shown turn back, the lit cells of an Echo go dark */
  | { type: "endReveal"; now: number }
  | { type: "endEcho" };

export const initialGameState: IGameState = {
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
  players: SOLO_PLAYERS,
  current: 0,
  scores: [0],
  playerTurns: [0],
  playerStreaks: [0],
  owners: {},
  away: [],
  spells: null,
};

/* the seat after the current one that is still there */
const nextSeat = ({ players, current, away }: IGameState): number => {
  for (let step = 1; step <= players.length; step++) {
    const seat = (current + step) % players.length;
    if (!away.includes(seat)) return seat;
  }
  return current;
};

const add = (values: number[], seat: number, amount: number): number[] =>
  values.map((value, i) => (i === seat ? value + amount : value));

/* shifts the start by the length of the pause */
const restart = (state: IGameState, now: number): IGameState => {
  if (state.pausedAt === null || state.startedAt === null) return state;
  return {
    ...state,
    startedAt: state.startedAt + Math.max(0, now - state.pausedAt),
    pausedAt: null,
  };
};

/* the page is back: what a spell shows goes on, and so does the clock */
const resume = (state: IGameState, now: number): IGameState => {
  const spells = state.spells && release(state.spells, now);
  const shown = spells === state.spells ? state : { ...state, spells };
  /* unless a spell holds the clock: it starts again when the cards turn back */
  return spells?.reveal?.frozen ? shown : restart(shown, now);
};

export const gameReducer = (
  state: IGameState,
  action: GameAction
): IGameState => {
  switch (action.type) {
    case "start": {
      const players = action.players?.length
        ? action.players.slice(0, MAX_PLAYERS)
        : SOLO_PLAYERS;
      const zeros = players.map(() => 0);
      return {
        ...initialGameState,
        gameId: state.gameId + 1,
        difficultyId: action.difficultyId,
        deckId: action.deckId,
        cards: action.cards,
        seed: action.seed ?? null,
        players,
        scores: zeros,
        playerTurns: zeros,
        playerStreaks: zeros,
        spells: getDifficulty(action.difficultyId).spells
          ? startSpells(players.length)
          : null,
      };
    }

    case "players":
      return action.players.length === state.players.length
        ? { ...state, players: action.players }
        : state;

    case "away": {
      const { player } = action;
      if (!Number.isInteger(player) || !state.players[player]) return state;
      if (state.away.includes(player) === action.away) return state;
      if (!action.away) {
        return { ...state, away: state.away.filter((seat) => seat !== player) };
      }

      /* somebody always stays to play */
      const away = [...state.away, player];
      if (away.length >= state.players.length) return state;
      if (player !== state.current) return { ...state, away };

      /* their open cards turn back and the next seat plays */
      const left = { ...state, away };
      return {
        ...left,
        picked: [],
        streak: 0,
        current: nextSeat(left),
        spells: left.spells && afterHide(left.spells),
      };
    }

    case "pause": {
      const running = state.startedAt !== null && state.finishedAt === null;
      const spells = state.spells && hold(state.spells, action.now);
      const held = spells === state.spells ? state : { ...state, spells };
      return running && state.pausedAt === null
        ? { ...held, pausedAt: action.now }
        : held;
    }

    case "resume":
      return resume(state, action.now);

    case "flip": {
      const card = state.cards.find(({ id }) => id === action.id);
      if (!card || card.matched || state.picked.includes(card.id)) return state;
      if (action.player !== undefined && action.player !== state.current) {
        return state;
      }
      /* with more players a miss stays up until it is hidden: all must see it */
      if (state.picked.length === 2 && state.players.length > 1) return state;
      /* a card that a spell shows turns back by itself first */
      if (state.spells?.reveal?.ids.includes(card.id)) return state;

      /* a card can only be picked on a visible board */
      const visible = resume(state, action.now);
      /* picking a third card hides the previous mismatch right away */
      const hidden = visible.picked.length === 2;
      const current =
        hidden && visible.spells
          ? { ...visible, spells: afterHide(visible.spells) }
          : visible;

      const picked = hidden ? [] : current.picked;
      const startedAt = current.startedAt ?? action.now;

      const first = current.cards.find(({ id }) => id === picked[0]);
      if (!first) return { ...current, picked: [card.id], startedAt };

      const turns = current.turns + 1;
      const seat = current.current;
      const playerTurns = add(current.playerTurns, seat, 1);
      if (first.src !== card.src) {
        /* a ward takes the miss: it is a turn, but not a miss */
        const forgiven = isWarded(current.spells, seat);
        return {
          ...current,
          picked: [first.id, card.id],
          turns,
          streak: forgiven ? current.streak : 0,
          misses: current.misses + (forgiven ? 0 : 1),
          startedAt,
          playerTurns,
          spells:
            current.spells &&
            afterMiss(current.spells, seat, [first.id, card.id]),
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
        /* a match scores for the seat, which goes again */
        scores: add(current.scores, seat, 1),
        playerTurns,
        playerStreaks: current.playerStreaks.map((best, i) =>
          i === seat ? Math.max(best, current.streak + 1) : best
        ),
        owners: { ...current.owners, [first.id]: seat, [card.id]: seat },
        spells:
          current.spells &&
          afterMatch(current.spells, seat, current.streak + 1, [
            first.id,
            card.id,
          ]),
      };
    }

    /* the turn passes once the miss has turned back, unless it was forgiven */
    case "hideMismatch":
      return state.picked.length === 2
        ? {
            ...state,
            picked: [],
            current: state.spells?.forgiving ? state.current : nextSeat(state),
            spells: state.spells && afterHide(state.spells),
          }
        : state;

    case "cast": {
      if (refusal(state, action.spell, action.player)) return state;
      /* a spell is a move: it starts the clock like the first card does */
      const current = resume(state, action.now);
      const next = castSpell(
        { ...current, startedAt: current.startedAt ?? action.now },
        action
      );
      return next.spells === current.spells ? state : next;
    }

    case "endReveal": {
      const { spells } = state;
      if (!spells?.reveal) return state;
      const shown = { ...state, spells: { ...spells, reveal: null } };
      return spells.reveal.frozen ? restart(shown, action.now) : shown;
    }

    case "endEcho":
      return state.spells?.echo
        ? { ...state, spells: { ...state.spells, echo: null } }
        : state;
  }
};
