import { getDifficulty } from "./config";
import type { IGameState } from "./gameReducer";
import {
  CHAIN_SHOW_MS,
  ECHO_MS,
  GLIMPSE_MS,
  MANA,
  NOVA_MS,
  SpellId,
  SpellTier,
  WARD_MISSES,
  getSpell,
  manaForMatch,
} from "./spells";

/*
 * What the spells do to a game, as plain functions for the reducer. Only a
 * board with spells has this state at all; everything in it can be sent to
 * another tab as it is.
 */

/* cards a spell shows for a moment: face up, but not picked */
export interface IReveal {
  spell: SpellId;
  ids: string[];
  /* when the cards turn back */
  until: number;
  /* the clock waits while they are shown */
  frozen: boolean;
}

export type EchoShape = "row" | "column" | "block" | "twin";

/* the cells an Echo lights up: the twin of its target is one of them */
export interface IEcho {
  target: string;
  ids: string[];
  until: number;
  shape: EchoShape;
  /* which row or column of the board as it was dealt, from 0, else -1 */
  line: number;
}

export interface ICast {
  spell: SpellId;
  tier: SpellTier;
  /* the seat that cast it */
  player: number;
  target: string | null;
  /* cards it showed or lit up */
  shown: string[];
  /* cards it found, two for every pair, the target and its twin first */
  found: string[];
}

export interface ISpellsState {
  /* per seat */
  mana: number[];
  /* misses that will be forgiven, and the tier of the ward that does it */
  wards: number[];
  wardTiers: number[];
  /* spells cast in this game, by spell id */
  casts: Record<string, number>;
  /* all casts and all forgiven misses of the game: the events go by these */
  count: number;
  forgiven: number;
  /* the miss on show right now was forgiven */
  forgiving: boolean;
  reveal: IReveal | null;
  echo: IEcho | null;
  /* cards of a forgiven miss, by card id: the same number for both of them */
  marks: Record<string, number>;
  /* set while the page is hidden: shown cards wait for the player */
  heldAt: number | null;
  last: ICast | null;
}

export type Refusal =
  "board" | "spell" | "over" | "turn" | "busy" | "mana" | "warded" | "target";

export interface ICastAction {
  type: "cast";
  spell: string;
  /* how far the caster has grown the spell: 1, 2 or 3 */
  tier: number;
  /* the card it is cast on, for a spell that needs one */
  target?: string;
  now: number;
  /* 0 to 1, decides everything a spell leaves to chance */
  roll: number;
  /* with a player the spell is only cast when it is that seat's turn */
  player?: number;
}

export const startSpells = (seats: number): ISpellsState => ({
  mana: Array.from({ length: seats }, () => MANA.start),
  wards: Array.from({ length: seats }, () => 0),
  wardTiers: Array.from({ length: seats }, () => 0),
  casts: {},
  count: 0,
  forgiven: 0,
  forgiving: false,
  reveal: null,
  echo: null,
  marks: {},
  heldAt: null,
  last: null,
});

const set = (values: number[], seat: number, value: number): number[] =>
  values.map((old, i) => (i === seat ? value : old));

const gain = (spells: ISpellsState, seat: number, amount: number) =>
  set(spells.mana, seat, Math.min(MANA.max, spells.mana[seat] + amount));

export const isTier = (value: unknown): value is SpellTier =>
  value === 1 || value === 2 || value === 3;

/* ---------- the board as it was dealt: rows x cols ---------- */

export type Area = "plus" | "square" | "diamond";

/*
 * The cells around one, itself included. plus: the four next to it, square:
 * all eight, diamond: the eight and one more straight on in four directions.
 */
export const cellsAround = (
  index: number,
  rows: number,
  cols: number,
  area: Area
): number[] => {
  const row = Math.floor(index / cols);
  const col = index % cols;
  const reach = area === "diamond" ? 2 : 1;
  const cells: number[] = [];

  for (let r = row - reach; r <= row + reach; r++) {
    for (let c = col - reach; c <= col + reach; c++) {
      if (r < 0 || c < 0 || r >= rows || c >= cols) continue;
      const far = Math.max(Math.abs(r - row), Math.abs(c - col));
      const steps = Math.abs(r - row) + Math.abs(c - col);
      const inside =
        area === "plus" ? steps <= 1 : far <= 1 || (far === 2 && steps === 2);
      if (inside) cells.push(r * cols + c);
    }
  }
  return cells;
};

/* a block of two by two with the cell in it: the roll says in which corner */
export const blockWith = (
  index: number,
  rows: number,
  cols: number,
  roll: number
): number[] => {
  const corner = Math.min(3, Math.floor(roll * 4));
  const top = Math.min(
    rows - 2,
    Math.max(0, Math.floor(index / cols) - (corner >> 1))
  );
  const left = Math.min(cols - 2, Math.max(0, (index % cols) - (corner & 1)));
  return [0, 1, cols, cols + 1].map((step) => top * cols + left + step);
};

/* ---------- what may be cast ---------- */

/* a spell is cast on a card that lies face down */
export const canTarget = (state: IGameState, id: string | undefined) => {
  const card = state.cards.find((other) => other.id === id);
  return (
    !!card &&
    !card.matched &&
    !state.picked.includes(card.id) &&
    !state.spells?.reveal?.ids.includes(card.id)
  );
};

/* why the seat whose turn it is can not cast the spell now, or null */
export const refusal = (
  state: IGameState,
  spellId: string,
  player?: number
): Refusal | null => {
  const { spells } = state;
  if (!spells || !state.cards.length) return "board";
  const spell = getSpell(spellId);
  if (!spell) return "spell";
  if (state.finishedAt !== null) return "over";
  if (player !== undefined && player !== state.current) return "turn";
  /* a miss or the cards of another spell are on show */
  if (state.picked.length === 2 || spells.reveal) return "busy";
  if (spells.mana[state.current] < spell.cost) return "mana";
  if (spell.id === "ward" && spells.wards[state.current] > 0) return "warded";
  return null;
};

/* ---------- what the turning of cards does to the spells ---------- */

/* a pair was found by turning cards: mana, and its marks have done their job */
export const afterMatch = (
  spells: ISpellsState,
  seat: number,
  streak: number,
  ids: string[]
): ISpellsState => ({
  ...spells,
  mana: gain(spells, seat, manaForMatch(streak)),
  marks: withoutMarks(spells.marks, ids),
  echo: null,
});

/* true when the next miss of the seat is forgiven */
export const isWarded = (spells: ISpellsState | null, seat: number) =>
  !!spells && spells.wards[seat] > 0;

export const afterMiss = (
  spells: ISpellsState,
  seat: number,
  ids: string[]
): ISpellsState => {
  if (!isWarded(spells, seat)) {
    return { ...spells, mana: gain(spells, seat, MANA.miss), echo: null };
  }
  const forgiven = spells.forgiven + 1;
  return {
    ...spells,
    wards: set(spells.wards, seat, spells.wards[seat] - 1),
    forgiven,
    forgiving: true,
    echo: null,
    marks:
      spells.wardTiers[seat] >= 3
        ? {
            ...withoutMarks(spells.marks, ids),
            ...Object.fromEntries(ids.map((id) => [id, forgiven])),
          }
        : spells.marks,
  };
};

/* the miss on show has turned back */
export const afterHide = (spells: ISpellsState): ISpellsState =>
  spells.forgiving ? { ...spells, forgiving: false } : spells;

/* a found card takes its mark and the mark of its partner in the miss away */
const withoutMarks = (marks: Record<string, number>, ids: string[]) => {
  const gone = ids.flatMap((id) => (id in marks ? [marks[id]] : []));
  if (!gone.length) return marks;
  return Object.fromEntries(
    Object.entries(marks).filter(([, mark]) => !gone.includes(mark))
  );
};

/* ---------- time ---------- */

/* the page is hidden: what is shown waits */
export const hold = (spells: ISpellsState, now: number): ISpellsState =>
  spells.heldAt === null && (spells.reveal || spells.echo)
    ? { ...spells, heldAt: now }
    : spells;

/* and goes on for as long as it had left */
export const release = (spells: ISpellsState, now: number): ISpellsState => {
  if (spells.heldAt === null) return spells;
  const waited = Math.max(0, now - spells.heldAt);
  return {
    ...spells,
    heldAt: null,
    reveal: spells.reveal && {
      ...spells.reveal,
      until: spells.reveal.until + waited,
    },
    echo: spells.echo && { ...spells.echo, until: spells.echo.until + waited },
  };
};

/* ---------- casting ---------- */

/*
 * Casts the spell on a game that may cast it (see refusal) and whose clock
 * runs. Returns the same state when the spell can not be cast after all.
 */
export const castSpell = (
  state: IGameState,
  action: ICastAction
): IGameState => {
  const spell = getSpell(action.spell);
  const { spells } = state;
  const { tier, now } = action;
  if (!spell || !spells || !isTier(tier)) return state;
  const aimed = spell.target === "card";
  if (aimed && !canTarget(state, action.target)) return state;

  const roll =
    typeof action.roll === "number" && action.roll >= 0 && action.roll < 1
      ? action.roll
      : 0;
  const seat = state.current;
  const { rows, cols } = getDifficulty(state.difficultyId);
  const target = aimed
    ? state.cards.findIndex((c) => c.id === action.target)
    : -1;
  const twin = aimed
    ? state.cards.findIndex(
        (card, i) => i !== target && card.src === state.cards[target].src
      )
    : -1;
  if (aimed && twin < 0) return state;

  const faceDown = (cards: IGameState["cards"], picked: string[]) => {
    return (cells: number[]) =>
      cells
        .filter((i) => !cards[i].matched && !picked.includes(cards[i].id))
        .map((i) => cards[i].id);
  };
  const hidden = faceDown(state.cards, state.picked);
  const all = state.cards.map((_, i) => i);

  const paid: ISpellsState = {
    ...spells,
    mana: set(spells.mana, seat, spells.mana[seat] - spell.cost),
    casts: { ...spells.casts, [spell.id]: (spells.casts[spell.id] ?? 0) + 1 },
    count: spells.count + 1,
  };
  const cast = (shown: string[] = [], found: string[] = []): ICast => ({
    spell: spell.id,
    tier,
    player: seat,
    target: aimed ? state.cards[target].id : null,
    shown,
    found,
  });
  const reveal = (ids: string[], ms: number, frozen = false): IReveal | null =>
    ids.length ? { spell: spell.id, ids, until: now + ms, frozen } : null;

  switch (spell.id) {
    case "glimpse": {
      const area = tier === 1 ? "plus" : tier === 2 ? "square" : "diamond";
      const shown = hidden(cellsAround(target, rows, cols, area));
      return {
        ...state,
        spells: {
          ...paid,
          reveal: reveal(shown, GLIMPSE_MS[tier - 1]),
          last: cast(shown),
        },
      };
    }

    case "ward":
      return {
        ...state,
        spells: {
          ...paid,
          wards: set(paid.wards, seat, WARD_MISSES[tier - 1]),
          wardTiers: set(paid.wardTiers, seat, tier),
          last: cast(),
        },
      };

    case "echo": {
      const byRow = roll < 0.5;
      const shape: EchoShape =
        tier === 1 ? (byRow ? "row" : "column") : tier === 2 ? "block" : "twin";
      const line = byRow ? Math.floor(twin / cols) : twin % cols;
      const cells =
        shape === "twin"
          ? [twin]
          : shape === "block"
            ? blockWith(twin, rows, cols, roll)
            : all.filter(
                (i) => (byRow ? Math.floor(i / cols) : i % cols) === line
              );
      const ids = hidden(cells.filter((i) => i !== target));
      return {
        ...state,
        spells: {
          ...paid,
          echo: {
            target: state.cards[target].id,
            ids,
            until: now + ECHO_MS,
            shape,
            line: tier === 1 ? line : -1,
          },
          last: cast(ids),
        },
      };
    }

    case "chain": {
      const struck = [target, twin];
      if (tier === 3) {
        /* the pairs that are left, in the order they lie on the board */
        const left = Array.from(
          new Set(
            state.cards
              .filter((card, i) => !card.matched && !struck.includes(i))
              .map(({ src }) => src)
          )
        );
        const next = left[Math.floor(roll * left.length)];
        struck.push(...all.filter((i) => state.cards[i].src === next));
      }
      const found = struck.map((i) => state.cards[i].id);
      const cards = state.cards.map((card) =>
        found.includes(card.id) ? { ...card, matched: true } : card
      );
      const picked = state.picked.filter((id) => !found.includes(id));
      const shown =
        tier >= 2
          ? faceDown(cards, picked)(cellsAround(twin, rows, cols, "square"))
          : [];

      return {
        ...state,
        cards,
        picked: picked.length === state.picked.length ? state.picked : picked,
        finishedAt: cards.every((card) => card.matched) ? now : null,
        /* pairs for the caster, but no turn and nothing for the streak */
        scores: set(state.scores, seat, state.scores[seat] + found.length / 2),
        owners: {
          ...state.owners,
          ...Object.fromEntries(found.map((id) => [id, seat])),
        },
        spells: {
          ...paid,
          marks: withoutMarks(paid.marks, found),
          echo: null,
          reveal: reveal(shown, CHAIN_SHOW_MS),
          last: cast(shown, found),
        },
      };
    }

    case "nova": {
      const shown = hidden(all);
      const frozen = tier === 3 && shown.length > 0;
      return {
        ...state,
        /* at the last tier the clock stops until the cards turn back */
        pausedAt: frozen ? now : state.pausedAt,
        spells: {
          ...paid,
          reveal: reveal(shown, NOVA_MS[tier - 1], frozen),
          last: cast(shown),
        },
      };
    }
  }
};
