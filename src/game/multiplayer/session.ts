import { DeckId, DifficultyId } from "../config";
import { IGameState } from "../gameReducer";
import { PlayerColorId, SHARED_MISMATCH_DELAY_MS } from "../players";
import { SpellId, SpellTier } from "../spells";

import { CloseReason, IRoomSeat, RejectReason } from "./protocol";
import {
  GuestIntent,
  HostAction,
  IGuestState,
  IHostState,
  IStep,
  createGuest,
  createHost,
  gameOf,
  guestReceive,
  guestSend,
  hostAct,
  hostReceive,
  isFromHost,
  seatOf,
  seedFor,
} from "./room";
import { RoomTransport } from "./transport";

/*
 * A room that runs: the functions of room.ts on a transport, with the timers
 * they need. The same for every transport, and nothing here knows about React.
 */

/* a guest that hears nothing asks again, then gives up */
export const JOIN_RETRY_MS = 700;
export const JOIN_TIMEOUT_MS = 2000;
/* how long the host may take to answer a guest that asked for the state */
export const SYNC_TIMEOUT_MS = 2500;
/* how long after a miss should be gone a guest asks the host where it is */
export const NUDGE_AFTER_MS = 250;
/* no spell shows its cards for longer, whatever a clock says */
const REVEAL_LIMIT_MS = 5000;

export type RoomEnd =
  | RejectReason
  | CloseReason
  | "removed"
  /* nobody answered to the code */
  | "not-found"
  /* this player left, or closed the room as its host */
  | "left";

export interface IRoomView {
  role: "host" | "guest";
  code: string;
  /* the player id of this session */
  me: string;
  status: "joining" | "lobby" | "playing" | "ended";
  /* why it ended */
  reason: RoomEnd | null;
  hostId: string | null;
  seats: IRoomSeat[];
  /* the seat of this session, -1 before it has one */
  seat: number;
  game: IGameState | null;
  /* a guest asked and the host did not answer in time */
  quiet: boolean;
}

export interface IRoomSession {
  getView(): IRoomView;
  subscribe(listener: () => void): () => void;
  flip(card: string): void;
  /* tier: how far this player has grown the spell */
  cast(spell: SpellId, tier: SpellTier, target?: string): void;
  rename(name: string): void;
  /* deals a game for everybody who is there: the host at any time, a guest
     once a game is over */
  deal(): void;
  /* host: the board of the next game */
  configure(difficultyId: DifficultyId, deckId: DeckId): void;
  /* guest: asks for the state again, which also shows if the host is there */
  sync(): void;
  /* a guest leaves the room, the host closes it for everybody */
  leave(): void;
}

export interface IClock {
  now(): number;
  setTimer(run: () => void, ms: number): unknown;
  clearTimer(timer: unknown): void;
}

const systemClock: IClock = {
  now: () => Date.now(),
  setTimer: (run, ms) => setTimeout(run, ms),
  clearTimer: (timer) => clearTimeout(timer as ReturnType<typeof setTimeout>),
};

interface IPlayerOptions {
  code: string;
  id: string;
  name: string;
  /* the colour the player has on this device, theirs if nobody else has it */
  color?: PlayerColorId;
}

interface IHostSessionOptions extends IPlayerOptions {
  difficultyId: DifficultyId;
  deckId: DeckId;
}

const hostView = (state: IHostState, left: boolean): IRoomView => ({
  role: "host",
  code: state.code,
  me: state.hostId,
  status: left ? "ended" : state.phase,
  reason: left ? "left" : null,
  hostId: state.hostId,
  seats: state.seats,
  seat: state.seats.findIndex(({ id }) => id === state.hostId),
  game: state.game,
  quiet: false,
});

export const createHostSession = (
  transport: RoomTransport,
  options: IHostSessionOptions,
  clock: IClock = systemClock
): IRoomSession => {
  const listeners = new Set<() => void>();
  let state = createHost(options);
  let view = hostView(state, false);
  let hiding: unknown = null;
  let shownAt = 0;
  /* what a spell shows turns back, and an Echo goes dark, on the host's clock */
  let concealing: unknown = null;
  let fading: unknown = null;

  const act = (action: HostAction) =>
    apply(hostAct(state, action, clock.now()));

  const apply = ({ state: next, send }: IStep<IHostState>) => {
    const before = state;
    state = next;
    send.forEach((message) => transport.send(message));

    /* a miss turns back after a while, on the host's clock for everybody */
    const picked = state.game?.picked;
    if (picked !== before.game?.picked) {
      clock.clearTimer(hiding);
      shownAt = clock.now();
      hiding =
        picked?.length === 2
          ? clock.setTimer(
              () => act({ type: "hideMismatch" }),
              SHARED_MISMATCH_DELAY_MS
            )
          : null;
    }

    const reveal = state.game?.spells?.reveal ?? null;
    if (reveal !== (before.game?.spells?.reveal ?? null)) {
      clock.clearTimer(concealing);
      concealing = reveal
        ? clock.setTimer(
            () => act({ type: "endReveal" }),
            Math.max(0, reveal.until - clock.now())
          )
        : null;
    }
    const echo = state.game?.spells?.echo ?? null;
    if (echo !== (before.game?.spells?.echo ?? null)) {
      clock.clearTimer(fading);
      fading = echo
        ? clock.setTimer(
            () => act({ type: "endEcho" }),
            Math.max(0, echo.until - clock.now())
          )
        : null;
    }

    if (state.seq === before.seq && state.closed === before.closed) return;
    view = hostView(state, state.closed);
    listeners.forEach((listener) => listener());
  };

  const stop = transport.subscribe((raw) => {
    /*
     * a browser slows the timers of a tab nobody looks at, but still hands it
     * its messages: any of them is a chance to turn back a miss that is due
     */
    const due = clock.now() - shownAt >= SHARED_MISMATCH_DELAY_MS;
    if (hiding !== null && due) act({ type: "hideMismatch" });
    const spells = state.game?.spells;
    if (spells?.reveal && clock.now() >= spells.reveal.until) {
      act({ type: "endReveal" });
    }
    if (spells?.echo && clock.now() >= spells.echo.until) {
      act({ type: "endEcho" });
    }
    apply(hostReceive(state, raw, clock.now()));
  });

  return {
    getView: () => view,
    subscribe(listener) {
      listeners.add(listener);
      return () => listeners.delete(listener);
    },
    flip: (card) => act({ type: "flip", card }),
    cast: (spell, tier, target) => act({ type: "cast", spell, tier, target }),
    rename: (name) => act({ type: "rename", name }),
    deal: () => act({ type: "start", seed: seedFor(state, clock.now()) }),
    configure: (difficultyId, deckId) =>
      act({ type: "configure", difficultyId, deckId }),
    sync() {},
    leave() {
      if (state.closed) return;
      act({ type: "close" });
      clock.clearTimer(hiding);
      clock.clearTimer(concealing);
      clock.clearTimer(fading);
      stop();
      transport.close();
    },
  };
};

const guestView = (
  state: IGuestState,
  game: IGameState | null,
  end: RoomEnd | null,
  quiet: boolean
): IRoomView => {
  const over = end ?? state.reason;
  return {
    role: "guest",
    code: state.code,
    me: state.id,
    status: over
      ? "ended"
      : state.status === "joined" && state.snapshot
        ? state.snapshot.phase
        : "joining",
    reason: over,
    hostId: state.snapshot?.hostId ?? null,
    seats: state.snapshot?.seats ?? [],
    seat: seatOf(state.snapshot, state.id),
    game: over ? null : game,
    quiet: quiet && !over,
  };
};

export const createGuestSession = (
  transport: RoomTransport,
  options: IPlayerOptions,
  clock: IClock = systemClock
): IRoomSession => {
  const listeners = new Set<() => void>();
  /* numbered from the clock: still higher than before after a reload */
  let state = createGuest({ ...options, n: clock.now() });
  let game: IGameState | null = null;
  let end: RoomEnd | null = null;
  let quiet = false;
  let view = guestView(state, game, end, quiet);
  let waiting: unknown = null;
  let nudge: unknown = null;
  const timers: unknown[] = [];

  const publish = () => {
    view = guestView(state, game, end, quiet);
    listeners.forEach((listener) => listener());
  };

  const finish = () => {
    timers.forEach((timer) => clock.clearTimer(timer));
    clock.clearTimer(waiting);
    clock.clearTimer(nudge);
    stop();
    transport.close();
  };

  const send = (intent: GuestIntent) => {
    const step = guestSend(state, intent);
    state = step.state;
    step.send.forEach((message) => transport.send(message));
  };

  const stop = transport.subscribe((raw) => {
    if (end) return;
    const before = state;
    const heard = isFromHost(state, raw);
    state = guestReceive(state, raw);

    /* the host is there after all */
    if (heard) {
      clock.clearTimer(waiting);
      waiting = null;
    }
    if (state === before && !(heard && quiet)) return;
    quiet = heard ? false : quiet;

    if (state.snapshot !== before.snapshot) {
      game = gameOf(state.snapshot, game);
      /*
       * a miss or the cards of a spell that stay too long: the host may
       * sleep, a question wakes it
       */
      clock.clearTimer(nudge);
      const reveal = game?.spells?.reveal;
      const overdue =
        game?.picked.length === 2
          ? SHARED_MISMATCH_DELAY_MS
          : reveal
            ? Math.min(REVEAL_LIMIT_MS, Math.max(0, reveal.until - clock.now()))
            : null;
      nudge =
        overdue === null
          ? null
          : clock.setTimer(
              () => send({ type: "sync" }),
              overdue + NUDGE_AFTER_MS
            );
    }
    if (state.status === "rejected" || state.status === "closed") finish();
    publish();
  });

  send({ type: "join" });
  timers.push(
    clock.setTimer(() => {
      if (state.status === "joining") send({ type: "join" });
    }, JOIN_RETRY_MS),
    clock.setTimer(() => {
      if (state.status !== "joining" || end) return;
      /* takes back the seat in case the room is only slow */
      send({ type: "leave" });
      end = "not-found";
      finish();
      publish();
    }, JOIN_TIMEOUT_MS)
  );

  return {
    getView: () => view,
    subscribe(listener) {
      listeners.add(listener);
      return () => listeners.delete(listener);
    },
    flip: (card) => send({ type: "flip", card }),
    cast: (spell, tier, target) => send({ type: "cast", spell, tier, target }),
    rename: (name) => send({ type: "rename", name }),
    deal: () => send({ type: "again" }),
    configure() {},
    sync() {
      if (end || state.status !== "joined") return;
      send({ type: "sync" });
      if (waiting !== null) return;
      waiting = clock.setTimer(() => {
        waiting = null;
        quiet = true;
        publish();
      }, SYNC_TIMEOUT_MS);
    },
    leave() {
      if (end || view.status === "ended") return;
      send({ type: "leave" });
      end = "left";
      finish();
      publish();
    },
  };
};
