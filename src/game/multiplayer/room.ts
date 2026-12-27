import {
  DeckId,
  DifficultyId,
  deckSupports,
  getDeck,
  getDifficulty,
  pairsFor,
} from "../config";
import { ICard, dealBoard, seededRandom } from "../deck";
import { IGameState, gameReducer, initialGameState } from "../gameReducer";
import {
  IPlayer,
  MAX_PLAYERS,
  PLAYER_NAME_LENGTH,
  PlayerColorId,
  cleanPlayerName,
  freeColor,
  uniqueName,
} from "../players";
import { SpellId, SpellTier } from "../spells";

import {
  CloseReason,
  GuestMessage,
  HostMessage,
  IEnvelope,
  IGameSnapshot,
  IRoomSeat,
  IRoomSnapshot,
  PROTOCOL_VERSION,
  RejectReason,
  RoomMessage,
  RoomPhase,
  isHostMessage,
  parseMessage,
} from "./protocol";

/*
 * A room, as plain functions: a state and a message go in, a new state and
 * the messages to send come out. Nothing here knows how messages travel, see
 * transport.ts, or about timers, see session.ts.
 */

export interface IStep<State> {
  state: State;
  send: RoomMessage[];
}

/* how many senders the host remembers the last intent of */
const HEARD_LIMIT = 32;

/* ---------- the host ---------- */

export interface IHostState {
  code: string;
  hostId: string;
  phase: RoomPhase;
  seats: IRoomSeat[];
  difficultyId: DifficultyId;
  deckId: DeckId;
  /* the one true game of the room */
  game: IGameState | null;
  /* the number of the last state that was sent */
  seq: number;
  /* the highest intent number handled, per sender */
  heard: Record<string, number>;
  closed: boolean;
}

export type HostAction =
  /* deals a new game for everyone who is connected */
  | { type: "start"; seed: string }
  | { type: "flip"; card: string }
  | { type: "hideMismatch" }
  | { type: "cast"; spell: SpellId; tier: SpellTier; target?: string }
  /* what a spell shows turns back, what an Echo lit goes dark */
  | { type: "endReveal" }
  | { type: "endEcho" }
  | { type: "rename"; name: string }
  /* the board of the next game */
  | { type: "configure"; difficultyId: DifficultyId; deckId: DeckId }
  | { type: "close" };

interface IHostOptions {
  code: string;
  id: string;
  name: string;
  /* the colour the player has on this device */
  color?: PlayerColorId;
  difficultyId: DifficultyId;
  deckId: DeckId;
}

export const createHost = ({
  code,
  id,
  name,
  color,
  difficultyId,
  deckId,
}: IHostOptions): IHostState => ({
  code,
  hostId: id,
  phase: "lobby",
  seats: [
    {
      id,
      name: cleanPlayerName(name, 0),
      color: color ?? freeColor([]),
      connected: true,
    },
  ],
  difficultyId,
  deckId,
  game: null,
  seq: 1,
  heard: {},
  closed: false,
});

const snapshotGame = (game: IGameState): IGameSnapshot => ({
  round: game.gameId,
  seed: game.seed ?? "",
  picked: game.picked,
  owners: game.owners,
  current: game.current,
  scores: game.scores,
  playerTurns: game.playerTurns,
  playerStreaks: game.playerStreaks,
  turns: game.turns,
  streak: game.streak,
  bestStreak: game.bestStreak,
  misses: game.misses,
  startedAt: game.startedAt,
  finishedAt: game.finishedAt,
  spells: game.spells && { ...game.spells, heldAt: null },
});

/* of a running game the board it was dealt for, not the one chosen for the next */
export const snapshotOf = (state: IHostState): IRoomSnapshot => ({
  phase: state.phase,
  hostId: state.hostId,
  seats: state.seats,
  difficultyId: state.game?.difficultyId ?? state.difficultyId,
  deckId: state.game?.deckId ?? state.deckId,
  game: state.game && snapshotGame(state.game),
});

const envelope = ({ code, hostId }: IHostState): IEnvelope => ({
  v: PROTOCOL_VERSION,
  room: code,
  from: hostId,
});

export const stateMessage = (state: IHostState): HostMessage => ({
  ...envelope(state),
  type: "state",
  seq: state.seq,
  snapshot: snapshotOf(state),
});

const same = <State>(state: State): IStep<State> => ({ state, send: [] });

/* every change gets the next number and goes to everyone */
const changed = (state: IHostState): IStep<IHostState> => {
  const next = { ...state, seq: state.seq + 1 };
  return { state: next, send: [stateMessage(next)] };
};

const playersOf = (seats: IRoomSeat[]): IPlayer[] =>
  seats.map(({ id, name, color }) => ({ id, name, color }));

const withSeats = (state: IHostState, seats: IRoomSeat[]): IHostState => ({
  ...state,
  seats,
  game:
    state.game &&
    gameReducer(state.game, { type: "players", players: playersOf(seats) }),
});

const rename = (state: IHostState, seat: number, name: string) => {
  const others = state.seats.filter((_, i) => i !== seat).map((s) => s.name);
  const next = uniqueName(cleanPlayerName(name, seat), others);
  if (next === state.seats[seat].name) return state;
  return withSeats(
    state,
    state.seats.map((s, i) => (i === seat ? { ...s, name: next } : s))
  );
};

const setConnected = (state: IHostState, seat: number, connected: boolean) => ({
  ...state,
  seats: state.seats.map((s, i) => (i === seat ? { ...s, connected } : s)),
  game:
    state.game &&
    gameReducer(state.game, { type: "away", player: seat, away: !connected }),
});

const flip = (state: IHostState, seat: number, card: string, now: number) => {
  if (state.phase !== "playing" || !state.game) return same(state);
  const game = gameReducer(state.game, {
    type: "flip",
    id: card,
    now,
    player: seat,
  });
  /* not their turn, or not a card that can be turned */
  return game === state.game ? same(state) : changed({ ...state, game });
};

/*
 * A spell of the seat. The host checks it like a card (turn, mana, target, see
 * the reducer) and decides what the spell leaves to chance: the roll comes
 * from the seed, the casts so far and the time, never from the caster.
 */
const cast = (
  state: IHostState,
  seat: number,
  spell: SpellId,
  tier: SpellTier,
  target: string | undefined,
  now: number
) => {
  if (state.phase !== "playing" || !state.game?.spells) return same(state);
  const roll = seededRandom(
    `${state.game.seed}-${state.game.spells.count}-${now}`
  )();
  const game = gameReducer(state.game, {
    type: "cast",
    spell,
    tier,
    target,
    now,
    roll,
    player: seat,
  });
  return game === state.game ? same(state) : changed({ ...state, game });
};

/* a new game for everybody who is connected */
const deal = (state: IHostState, seed: string): IStep<IHostState> => {
  /* whoever has left does not get a seat in the new game */
  const seats = state.seats.filter(({ connected }) => connected);
  if (seats.length < 2 || !seed) return same(state);

  const cards = dealBoard(state.difficultyId, state.deckId, seededRandom(seed));
  const game = gameReducer(state.game ?? initialGameState, {
    type: "start",
    difficultyId: state.difficultyId,
    deckId: state.deckId,
    cards,
    seed,
    players: playersOf(seats),
  });
  return changed({ ...state, phase: "playing", seats, game });
};

/* the same board for nobody twice: the room, the round and the time */
export const seedFor = (state: IHostState, now: number): string =>
  `${state.code}-${(state.game?.gameId ?? 0) + 1}-${now.toString(36)}`;

/* what the host does itself */
export const hostAct = (
  state: IHostState,
  action: HostAction,
  now: number
): IStep<IHostState> => {
  if (state.closed) return same(state);
  const seat = state.seats.findIndex(({ id }) => id === state.hostId);

  switch (action.type) {
    case "start":
      return deal(state, action.seed);

    case "flip":
      return flip(state, seat, action.card, now);

    case "hideMismatch":
    case "endEcho":
    case "endReveal": {
      if (!state.game) return same(state);
      const game = gameReducer(
        state.game,
        action.type === "endReveal" ? { type: "endReveal", now } : action
      );
      return game === state.game ? same(state) : changed({ ...state, game });
    }

    case "cast":
      return cast(state, seat, action.spell, action.tier, action.target, now);

    case "rename": {
      const next = rename(state, seat, action.name);
      return next === state ? same(state) : changed(next);
    }

    case "configure": {
      const { difficultyId, deckId } = action;
      if (!deckSupports(getDeck(deckId), getDifficulty(difficultyId))) {
        return same(state);
      }
      if (difficultyId === state.difficultyId && deckId === state.deckId) {
        return same(state);
      }
      /* a running game keeps its board, the next one is dealt from these */
      return state.phase === "lobby"
        ? changed({ ...state, difficultyId, deckId })
        : same({ ...state, difficultyId, deckId });
    }

    case "close":
      return {
        state: { ...state, closed: true },
        send: [{ ...envelope(state), type: "closed", reason: "host-left" }],
      };
  }
};

const remember = (state: IHostState, { from, n }: GuestMessage) => {
  const heard = { ...state.heard, [from]: n };
  /* strangers that knocked long ago are forgotten first */
  const ids = Object.keys(heard);
  for (const id of ids) {
    if (Object.keys(heard).length <= HEARD_LIMIT) break;
    if (id !== from && !state.seats.some((seat) => seat.id === id)) {
      delete heard[id];
    }
  }
  return { ...state, heard };
};

const handle = (
  state: IHostState,
  message: GuestMessage,
  now: number
): IStep<IHostState> => {
  const seat = state.seats.findIndex(({ id }) => id === message.from);
  const reject = (reason: RejectReason): IStep<IHostState> => ({
    state,
    send: [{ ...envelope(state), type: "reject", to: message.from, reason }],
  });

  if (message.type === "join") {
    if (seat >= 0) {
      /* somebody who was here comes back to their seat */
      return changed(
        rename(setConnected(state, seat, true), seat, message.name)
      );
    }
    if (state.phase !== "lobby") return reject("started");
    if (state.seats.length >= MAX_PLAYERS) return reject("full");

    const taken = state.seats.map(({ name }) => name);
    const colors = state.seats.map(({ color }) => color);
    const wanted = message.color;
    return changed({
      ...state,
      seats: [
        ...state.seats,
        {
          id: message.from,
          name: uniqueName(
            cleanPlayerName(message.name, state.seats.length),
            taken
          ),
          color:
            wanted && !colors.includes(wanted) ? wanted : freeColor(colors),
          connected: true,
        },
      ],
    });
  }

  /* everything else is for players of this room only */
  if (seat < 0) return same(state);

  switch (message.type) {
    case "leave":
      if (state.phase === "lobby") {
        return changed({
          ...state,
          seats: state.seats.filter((_, i) => i !== seat),
        });
      }
      return state.seats[seat].connected
        ? changed(setConnected(state, seat, false))
        : same(state);

    case "flip":
      return state.seats[seat].connected
        ? flip(state, seat, message.card, now)
        : same(state);

    case "cast":
      return state.seats[seat].connected
        ? cast(state, seat, message.spell, message.tier, message.target, now)
        : same(state);

    case "rename": {
      const next = rename(state, seat, message.name);
      return next === state ? same(state) : changed(next);
    }

    case "again":
      return state.game?.finishedAt != null && state.seats[seat].connected
        ? deal(state, seedFor(state, now))
        : same(state);

    case "sync":
      return { state, send: [stateMessage(state)] };
  }
};

/* whatever arrives at the host, from anybody */
export const hostReceive = (
  state: IHostState,
  raw: unknown,
  now: number
): IStep<IHostState> => {
  const message = parseMessage(raw);
  if (!message || state.closed || message.room !== state.code) {
    return same(state);
  }
  /* only the host itself speaks as the host */
  if (isHostMessage(message) || message.from === state.hostId) {
    return same(state);
  }
  /* seen before, or older than what was seen: sent twice or overtaken */
  if (message.n <= (state.heard[message.from] ?? -1)) return same(state);

  return handle(remember(state, message), message, now);
};

/* ---------- a guest ---------- */

export type GuestStatus = "joining" | "joined" | "rejected" | "closed";

export interface IGuestState {
  code: string;
  id: string;
  name: string;
  status: GuestStatus;
  /* why the guest is not in the room (any more) */
  reason: RejectReason | CloseReason | "removed" | null;
  color?: PlayerColorId;
  /* of the snapshot, older ones are ignored */
  seq: number;
  snapshot: IRoomSnapshot | null;
  /* the number of the last intent that was sent */
  n: number;
}

export type GuestIntent =
  | { type: "join" }
  | { type: "leave" }
  | { type: "flip"; card: string }
  | { type: "cast"; spell: SpellId; tier: SpellTier; target?: string }
  | { type: "rename"; name: string }
  | { type: "again" }
  | { type: "sync" };

interface IGuestOptions {
  code: string;
  id: string;
  name: string;
  /* the colour the player would like to have */
  color?: PlayerColorId;
  /* the first intent gets the next number: start from the clock after a reload */
  n?: number;
}

export const createGuest = ({
  code,
  id,
  name,
  color,
  n = 0,
}: IGuestOptions): IGuestState => ({
  code,
  id,
  /* as it was typed: the host cleans it and knows which seat it is for */
  name: name.slice(0, PLAYER_NAME_LENGTH * 4),
  color,
  status: "joining",
  reason: null,
  seq: 0,
  snapshot: null,
  n,
});

export const seatOf = (snapshot: IRoomSnapshot | null, id: string): number =>
  snapshot ? snapshot.seats.findIndex((seat) => seat.id === id) : -1;

/* the message for what the guest wants, or none when it can not be done */
export const guestSend = (
  state: IGuestState,
  intent: GuestIntent
): IStep<IGuestState> => {
  if (state.status === "rejected" || state.status === "closed") {
    return same(state);
  }
  const joined = state.status === "joined";
  const seat = seatOf(state.snapshot, state.id);

  /* leaving also takes back a join that has not been answered yet */
  if (intent.type === "join" && joined) return same(state);
  if (intent.type !== "join" && intent.type !== "leave" && !joined) {
    return same(state);
  }
  /* only the tab whose turn it is turns cards and casts spells */
  const move = intent.type === "flip" || intent.type === "cast";
  if (move && state.snapshot?.game?.current !== seat) return same(state);

  const next = {
    ...state,
    n: state.n + 1,
    name:
      intent.type === "rename"
        ? cleanPlayerName(intent.name, seat)
        : state.name,
  };
  const head: IEnvelope & { n: number } = {
    v: PROTOCOL_VERSION,
    room: state.code,
    from: state.id,
    n: next.n,
  };
  const message: GuestMessage =
    intent.type === "join"
      ? { ...head, type: "join", name: next.name, color: state.color }
      : intent.type === "rename"
        ? { ...head, type: "rename", name: next.name }
        : intent.type === "flip"
          ? { ...head, type: "flip", card: intent.card }
          : intent.type === "cast"
            ? {
                ...head,
                type: "cast",
                spell: intent.spell,
                tier: intent.tier,
                ...(intent.target === undefined
                  ? {}
                  : { target: intent.target }),
              }
            : { ...head, type: intent.type };
  return { state: next, send: [message] };
};

/* true for a message of this room's host, also one that changes nothing */
export const isFromHost = (state: IGuestState, raw: unknown): boolean => {
  const message = parseMessage(raw);
  return (
    !!message &&
    isHostMessage(message) &&
    message.room === state.code &&
    message.from === state.snapshot?.hostId
  );
};

/* whatever arrives at a guest, from anybody */
export const guestReceive = (state: IGuestState, raw: unknown): IGuestState => {
  const message = parseMessage(raw);
  if (!message || message.room !== state.code || !isHostMessage(message)) {
    return state;
  }
  if (state.status === "rejected" || state.status === "closed") return state;
  /* once the host is known nobody else is listened to */
  const hostId = state.snapshot?.hostId;
  if (hostId && message.from !== hostId) return state;

  switch (message.type) {
    case "state": {
      if (message.seq <= state.seq) return state;
      const seated = seatOf(message.snapshot, state.id) >= 0;
      if (!seated) {
        /* still waiting for the answer to the join */
        if (state.status === "joining") return state;
        return { ...state, status: "closed", reason: "removed" };
      }
      return {
        ...state,
        status: "joined",
        seq: message.seq,
        snapshot: message.snapshot,
        name: message.snapshot.seats[seatOf(message.snapshot, state.id)].name,
      };
    }

    case "reject":
      return message.to === state.id && state.status === "joining"
        ? { ...state, status: "rejected", reason: message.reason }
        : state;

    case "closed":
      /* a stranger can not close a room the guest has not even entered */
      return hostId
        ? { ...state, status: "closed", reason: message.reason }
        : state;
  }
};

/* ---------- the game of a snapshot ---------- */

const sameList = (a: readonly string[], b: readonly string[]) =>
  a.length === b.length && a.every((value, i) => value === b[i]);

/*
 * The game a guest shows. The cards are dealt from the seed, once per round.
 * Lists that did not change are kept as they are: the interface and the game
 * events tell a change by a new list.
 */
export const gameOf = (
  snapshot: IRoomSnapshot | null,
  previous: IGameState | null = null
): IGameState | null => {
  const game = snapshot?.game;
  if (!snapshot || !game) return null;
  const { difficultyId, deckId, seats } = snapshot;

  const kept =
    previous &&
    previous.gameId === game.round &&
    previous.seed === game.seed &&
    previous.difficultyId === difficultyId &&
    previous.deckId === deckId
      ? previous
      : null;

  const dealt: ICard[] =
    kept?.cards ?? dealBoard(difficultyId, deckId, seededRandom(game.seed));
  const matched = (id: string) => id in game.owners;
  const cards = dealt.every((card) => card.matched === matched(card.id))
    ? dealt
    : dealt.map((card) =>
        card.matched === matched(card.id)
          ? card
          : { ...card, matched: matched(card.id) }
      );

  return {
    gameId: game.round,
    difficultyId,
    deckId,
    cards,
    picked:
      kept && sameList(kept.picked, game.picked) ? kept.picked : game.picked,
    turns: game.turns,
    streak: game.streak,
    bestStreak: game.bestStreak,
    misses: game.misses,
    seed: game.seed,
    startedAt: game.startedAt,
    finishedAt: game.finishedAt,
    pausedAt: null,
    players: playersOf(seats),
    current: game.current,
    scores: game.scores,
    playerTurns: game.playerTurns,
    playerStreaks: game.playerStreaks,
    owners: game.owners,
    away: seats.flatMap(({ connected }, seat) => (connected ? [] : seat)),
    /* kept when nothing in it changed, like the lists above */
    spells:
      kept?.spells &&
      JSON.stringify(kept.spells) === JSON.stringify(game.spells)
        ? kept.spells
        : game.spells,
  };
};
