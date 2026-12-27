import {
  EchoShape,
  ICast,
  IEcho,
  IReveal,
  ISpellsState,
  isTier,
} from "../casting";
import {
  DECKS,
  DIFFICULTIES,
  DeckId,
  DifficultyId,
  deckSupports,
  pairsFor,
} from "../config";
import {
  MAX_PLAYERS,
  PLAYER_NAME_LENGTH,
  PlayerColorId,
  cleanPlayerName,
  isPlayerColor,
} from "../players";
import { MANA, SPELL_IDS, SpellId, SpellTier } from "../spells";

/*
 * What travels between the players of a room, see docs/MULTIPLAYER.md. The
 * host owns the game: guests send what they want to do, the host answers with
 * the whole state of the room.
 */
export const PROTOCOL_VERSION = 2;

export const ROOM_CODE_LENGTH = 4;
/* no vowels: a code never spells a word, and no I or O to mix up with 1 and 0 */
const CODE_LETTERS = "BCDFGHJKLMNPQRSTVWXZ";

export type RoomPhase = "lobby" | "playing";
export type RejectReason = "full" | "started";
export type CloseReason = "host-left";

export interface IRoomSeat {
  id: string;
  name: string;
  color: PlayerColorId;
  /* false once a player has left a running game, their seat is skipped */
  connected: boolean;
}

/* a game without its cards: everyone deals the same board from the seed */
export interface IGameSnapshot {
  /* counts the games dealt in this room */
  round: number;
  seed: string;
  picked: string[];
  /* the seat that found a matched card, by card id */
  owners: Record<string, number>;
  current: number;
  scores: number[];
  playerTurns: number[];
  playerStreaks: number[];
  turns: number;
  streak: number;
  bestStreak: number;
  misses: number;
  /* on the clock of the host */
  startedAt: number | null;
  finishedAt: number | null;
  /* mana, wards and what spells show, on a board with spells */
  spells: ISpellsState | null;
}

export interface IRoomSnapshot {
  phase: RoomPhase;
  hostId: string;
  /* in turn order once a game runs */
  seats: IRoomSeat[];
  difficultyId: DifficultyId;
  deckId: DeckId;
  game: IGameSnapshot | null;
}

export interface IEnvelope {
  v: typeof PROTOCOL_VERSION;
  room: string;
  /* the player id of the sender */
  from: string;
}

/* n only grows per sender: the host drops what it has seen or what is older */
type Intent<T> = IEnvelope & { n: number } & T;

export type GuestMessage =
  /* color: the one the player would like, they get it when it is free */
  | Intent<{ type: "join"; name: string; color?: PlayerColorId }>
  | Intent<{ type: "leave" }>
  | Intent<{ type: "flip"; card: string }>
  /* tier: how far the guest says it has grown the spell, there are no accounts */
  | Intent<{ type: "cast"; spell: SpellId; tier: SpellTier; target?: string }>
  | Intent<{ type: "rename"; name: string }>
  /* once a game is over anybody may ask for the next one */
  | Intent<{ type: "again" }>
  /* asks for the state again */
  | Intent<{ type: "sync" }>;

export type HostMessage =
  /* seq grows with every change, guests keep the newest */
  | (IEnvelope & { type: "state"; seq: number; snapshot: IRoomSnapshot })
  | (IEnvelope & { type: "reject"; to: string; reason: RejectReason })
  | (IEnvelope & { type: "closed"; reason: CloseReason });

export type RoomMessage = GuestMessage | HostMessage;

export const isHostMessage = (message: RoomMessage): message is HostMessage =>
  message.type === "state" ||
  message.type === "reject" ||
  message.type === "closed";

export const createRoomCode = (random: () => number = Math.random): string =>
  Array.from(
    { length: ROOM_CODE_LENGTH },
    () => CODE_LETTERS[Math.floor(random() * CODE_LETTERS.length)]
  ).join("");

/* what somebody typed or pasted, as a code: "bk-fx " is BKFX */
export const cleanRoomCode = (value: string): string =>
  value
    .toUpperCase()
    .replace(/[^A-Z]/g, "")
    .slice(0, ROOM_CODE_LENGTH);

export const isRoomCode = (value: unknown): value is string =>
  typeof value === "string" &&
  value.length === ROOM_CODE_LENGTH &&
  Array.from(value).every((letter) => CODE_LETTERS.includes(letter));

export const createPlayerId = (random: () => number = Math.random): string =>
  Array.from({ length: 12 }, () => Math.floor(random() * 36).toString(36)).join(
    ""
  );

/* ---------- reading what came over the wire ---------- */

type Fields = Record<string, unknown>;

const isObject = (value: unknown): value is Fields =>
  typeof value === "object" && value !== null && !Array.isArray(value);

const isCount = (value: unknown): value is number =>
  typeof value === "number" && Number.isSafeInteger(value) && value >= 0;

const isPlayerId = (value: unknown): value is string =>
  typeof value === "string" && /^[a-z0-9-]{6,36}$/i.test(value);

const isTime = (value: unknown): value is number | null =>
  value === null || (typeof value === "number" && Number.isFinite(value));

/* long enough for any name before the host has cleaned it */
const isRawName = (value: unknown): value is string =>
  typeof value === "string" && value.length <= PLAYER_NAME_LENGTH * 4;

/* card ids are the positions on the board: "0", "1", ... */
const isCardId = (value: unknown, cards: number): value is string =>
  typeof value === "string" &&
  /^\d{1,2}$/.test(value) &&
  String(Number(value)) === value &&
  Number(value) < cards;

const LARGEST_BOARD = Math.max(
  ...DIFFICULTIES.map(({ rows, cols }) => rows * cols)
);

const isCounts = (value: unknown, length: number): value is number[] =>
  Array.isArray(value) && value.length === length && value.every(isCount);

const parseSeat = (value: unknown): IRoomSeat | null => {
  if (!isObject(value)) return null;
  const { id, name, color, connected } = value;
  if (!isPlayerId(id) || !isPlayerColor(color)) return null;
  if (typeof connected !== "boolean") return null;
  /* the host sends clean names only */
  if (typeof name !== "string" || cleanPlayerName(name, 0) !== name) {
    return null;
  }
  return { id, name, color, connected };
};

const isSpellId = (value: unknown): value is SpellId =>
  SPELL_IDS.some((id) => id === value);

const isCardIds = (value: unknown, cards: number): value is string[] =>
  Array.isArray(value) &&
  value.length <= cards &&
  value.every((id) => isCardId(id, cards)) &&
  new Set(value).size === value.length;

const ECHO_SHAPES: EchoShape[] = ["row", "column", "block", "twin"];

const parseReveal = (value: unknown, cards: number): IReveal | null => {
  if (!isObject(value)) return null;
  const { spell, ids, until, frozen } = value;
  if (!isSpellId(spell) || !isCardIds(ids, cards) || !ids.length) return null;
  if (typeof until !== "number" || !Number.isFinite(until)) return null;
  return typeof frozen === "boolean" ? { spell, ids, until, frozen } : null;
};

const parseEcho = (value: unknown, cards: number): IEcho | null => {
  if (!isObject(value)) return null;
  const { target, ids, until, line } = value;
  const shape = ECHO_SHAPES.find((known) => known === value.shape);
  if (!shape || !isCardId(target, cards) || !isCardIds(ids, cards)) return null;
  if (typeof until !== "number" || !Number.isFinite(until)) return null;
  if (line !== -1 && (!isCount(line) || line >= cards)) return null;
  return { target, ids, until, shape, line: line as number };
};

const parseCast = (
  value: unknown,
  seats: number,
  cards: number
): ICast | null => {
  if (!isObject(value)) return null;
  const { spell, tier, player, target, shown, found } = value;
  if (!isSpellId(spell) || !isTier(tier)) return null;
  if (!isCount(player) || player >= seats) return null;
  if (target !== null && !isCardId(target, cards)) return null;
  if (!isCardIds(shown, cards) || !isCardIds(found, cards)) return null;
  return { spell, tier, player, target, shown, found };
};

/* the spells of a game, every field of them: null when anything is off */
const parseSpells = (
  value: unknown,
  seats: number,
  cards: number
): ISpellsState | null => {
  if (!isObject(value)) return null;
  const { mana, wards, wardTiers, casts, count, forgiven, marks } = value;
  if (
    !isCounts(mana, seats) ||
    !isCounts(wards, seats) ||
    !isCounts(wardTiers, seats)
  ) {
    return null;
  }
  if (mana.some((amount) => amount > MANA.max)) return null;
  if (wards.some((left) => left > 2) || wardTiers.some((tier) => tier > 3)) {
    return null;
  }
  if (!isCount(count) || !isCount(forgiven)) return null;
  if (typeof value.forgiving !== "boolean") return null;

  if (!isObject(casts) || !isObject(marks)) return null;
  const cast = Object.entries(casts);
  if (!cast.every(([id, times]) => isSpellId(id) && isCount(times)))
    return null;
  const marked = Object.entries(marks);
  if (!marked.every(([id, mark]) => isCardId(id, cards) && isCount(mark))) {
    return null;
  }

  const reveal =
    value.reveal === null ? null : parseReveal(value.reveal, cards);
  const echo = value.echo === null ? null : parseEcho(value.echo, cards);
  const last = value.last === null ? null : parseCast(value.last, seats, cards);
  if (value.reveal !== null && !reveal) return null;
  if (value.echo !== null && !echo) return null;
  if (value.last !== null && !last) return null;

  return {
    mana,
    wards,
    wardTiers,
    casts: Object.fromEntries(cast) as Record<string, number>,
    count,
    forgiven,
    forgiving: value.forgiving,
    reveal,
    echo,
    marks: Object.fromEntries(marked) as Record<string, number>,
    /* a room does not wait for a hidden page */
    heldAt: null,
    last,
  };
};

const parseGame = (
  value: unknown,
  seats: number,
  cards: number,
  magic: boolean
): IGameSnapshot | null => {
  if (!isObject(value)) return null;
  const { round, seed, picked, owners, current } = value;
  const { scores, playerTurns, playerStreaks } = value;
  const { turns, streak, bestStreak, misses, startedAt, finishedAt } = value;

  if (!isCount(round) || round < 1) return null;
  if (typeof seed !== "string" || !seed || seed.length > 64) return null;
  if (!isCount(current) || current >= seats) return null;
  if (
    !isCounts(scores, seats) ||
    !isCounts(playerTurns, seats) ||
    !isCounts(playerStreaks, seats)
  ) {
    return null;
  }
  if (![turns, streak, bestStreak, misses].every(isCount)) return null;
  if (!isTime(startedAt) || !isTime(finishedAt)) return null;

  if (!Array.isArray(picked) || picked.length > 2) return null;
  if (!picked.every((id) => isCardId(id, cards))) return null;
  if (new Set(picked).size !== picked.length) return null;

  if (!isObject(owners)) return null;
  const found = Object.entries(owners);
  const owned = scores.map(() => 0);
  for (const [id, seat] of found) {
    if (!isCardId(id, cards) || picked.includes(id)) return null;
    if (!isCount(seat) || seat >= seats) return null;
    owned[seat]++;
  }
  /* a pair is two cards, and the scores are the pairs */
  if (owned.some((count, seat) => count !== scores[seat] * 2)) return null;

  /* a board with spells has them, any other board has none */
  const spells = magic ? parseSpells(value.spells, seats, cards) : null;
  if (magic ? !spells : value.spells !== null && value.spells !== undefined) {
    return null;
  }
  if (spells?.reveal?.ids.some((id) => id in owners || picked.includes(id))) {
    return null;
  }

  return {
    round,
    seed,
    picked: picked as string[],
    owners: Object.fromEntries(found) as Record<string, number>,
    current,
    scores,
    playerTurns,
    playerStreaks,
    turns: turns as number,
    streak: streak as number,
    bestStreak: bestStreak as number,
    misses: misses as number,
    startedAt,
    finishedAt,
    spells,
  };
};

const parseSnapshot = (value: unknown): IRoomSnapshot | null => {
  if (!isObject(value)) return null;
  const { phase, hostId, seats, game } = value;
  if (phase !== "lobby" && phase !== "playing") return null;
  if (!isPlayerId(hostId)) return null;

  const difficulty = DIFFICULTIES.find(({ id }) => id === value.difficultyId);
  const deck = DECKS.find(({ id }) => id === value.deckId);
  if (!difficulty || !deck || !deckSupports(deck, difficulty)) return null;

  if (!Array.isArray(seats) || !seats.length || seats.length > MAX_PLAYERS) {
    return null;
  }
  const parsed = seats.map(parseSeat);
  if (parsed.some((seat) => seat === null)) return null;
  const list = parsed as IRoomSeat[];
  if (new Set(list.map(({ id }) => id)).size !== list.length) return null;
  if (!list.some(({ id }) => id === hostId)) return null;

  /* a room is playing exactly when it has a game */
  if ((phase === "playing") !== (game !== null && game !== undefined)) {
    return null;
  }
  const played =
    phase === "playing"
      ? parseGame(
          game,
          list.length,
          pairsFor(difficulty) * 2,
          difficulty.spells
        )
      : null;
  if (phase === "playing" && !played) return null;

  return {
    phase,
    hostId,
    seats: list,
    difficultyId: difficulty.id,
    deckId: deck.id,
    game: played,
  };
};

/*
 * Anything can arrive: another version of the game, a broken or a hostile
 * sender. Only a message that is right in every field gets through, rebuilt
 * from the fields that are known.
 */
export const parseMessage = (value: unknown): RoomMessage | null => {
  if (!isObject(value)) return null;
  const { v, room, from, type } = value;
  if (v !== PROTOCOL_VERSION || !isRoomCode(room) || !isPlayerId(from)) {
    return null;
  }
  const envelope = { v: PROTOCOL_VERSION, room, from } as const;

  switch (type) {
    case "state": {
      const snapshot = parseSnapshot(value.snapshot);
      if (!snapshot || snapshot.hostId !== from) return null;
      if (!isCount(value.seq) || value.seq < 1) return null;
      return { ...envelope, type, seq: value.seq, snapshot };
    }
    case "reject": {
      const { to, reason } = value;
      if (!isPlayerId(to)) return null;
      if (reason !== "full" && reason !== "started") return null;
      return { ...envelope, type, to, reason };
    }
    case "closed":
      return value.reason === "host-left"
        ? { ...envelope, type, reason: value.reason }
        : null;
  }

  const { n } = value;
  if (!isCount(n)) return null;
  switch (type) {
    case "join": {
      const { name, color } = value;
      if (!isRawName(name)) return null;
      if (color === undefined) return { ...envelope, type, n, name };
      return isPlayerColor(color)
        ? { ...envelope, type, n, name, color }
        : null;
    }
    case "rename":
      return isRawName(value.name)
        ? { ...envelope, type, n, name: value.name }
        : null;
    case "leave":
    case "again":
    case "sync":
      return { ...envelope, type, n };
    case "flip":
      return isCardId(value.card, LARGEST_BOARD)
        ? { ...envelope, type, n, card: value.card }
        : null;
    case "cast": {
      const { spell, tier, target } = value;
      if (!isSpellId(spell) || !isTier(tier)) return null;
      if (target === undefined) return { ...envelope, type, n, spell, tier };
      return isCardId(target, LARGEST_BOARD)
        ? { ...envelope, type, n, spell, tier, target }
        : null;
    }
    default:
      return null;
  }
};
