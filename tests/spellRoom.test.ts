import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { IGameState } from "../src/game/gameReducer";
import { SHARED_MISMATCH_DELAY_MS } from "../src/game/players";
import {
  PROTOCOL_VERSION,
  RoomMessage,
  parseMessage,
} from "../src/game/multiplayer/protocol";
import {
  GuestIntent,
  HostAction,
  IGuestState,
  IHostState,
  createGuest,
  createHost,
  gameOf,
  guestReceive,
  guestSend,
  hostAct,
  hostReceive,
  snapshotOf,
  stateMessage,
} from "../src/game/multiplayer/room";
import {
  JOIN_TIMEOUT_MS,
  createGuestSession,
  createHostSession,
} from "../src/game/multiplayer/session";
import { createMemoryHub } from "../src/game/multiplayer/transport";
import { ECHO_MS, GLIMPSE_MS, MANA } from "../src/game/spells";

const CODE = "BKFX";
const HOST = "host-000001";
const ids = ["guest-00001", "guest-00002", "guest-00003"];

/* a host and its guests without a wire, as in room.test.ts */
const table = (names: string[], difficultyId: "mega" | "easy" = "mega") => {
  const room = {
    host: createHost({
      code: CODE,
      id: HOST,
      name: "Hana",
      difficultyId,
      deckId: "ghosts",
    }) as IHostState,
    guests: [] as IGuestState[],
    sent: [] as RoomMessage[],
    now: 1000,

    toHost(message: unknown): RoomMessage[] {
      const step = hostReceive(room.host, message, room.now);
      room.host = step.state;
      room.sent.push(...step.send);
      step.send.forEach(room.toGuests);
      return step.send;
    },
    toGuests(message: unknown): void {
      room.guests = room.guests.map((guest) => guestReceive(guest, message));
    },
    act(action: HostAction): RoomMessage[] {
      const step = hostAct(room.host, action, room.now);
      room.host = step.state;
      room.sent.push(...step.send);
      step.send.forEach(room.toGuests);
      return step.send;
    },
    send(guest: number, intent: GuestIntent): RoomMessage[] {
      const step = guestSend(room.guests[guest], intent);
      room.guests[guest] = step.state;
      return step.send.flatMap(room.toHost);
    },
    /* what a guest that does not play by the rules sends */
    cheat(guest: number, fields: Record<string, unknown>): RoomMessage[] {
      const { id, n } = room.guests[guest];
      room.guests[guest] = { ...room.guests[guest], n: n + 1 };
      return room.toHost({
        v: PROTOCOL_VERSION,
        room: CODE,
        from: id,
        n: n + 1,
        ...fields,
      });
    },
  };
  names.forEach((name, i) => {
    room.guests.push(createGuest({ code: CODE, id: ids[i], name }));
    room.send(i, { type: "join" });
  });
  return room;
};

const playing = (names = ["Gus"]) => {
  const room = table(names);
  room.act({ type: "start", seed: "seed" });
  return room;
};

const pairsOf = (game: IGameState) => {
  const pairs = new Map<string, string[]>();
  game.cards.forEach(({ src, id }) =>
    pairs.set(src, [...(pairs.get(src) ?? []), id])
  );
  return Array.from(pairs.values());
};

/* a card in the middle of the 7 x 8 board: all its neighbours exist */
const MIDDLE = 3 * 8 + 3;

const spellsOf = (room: ReturnType<typeof table>) => room.host.game!.spells!;
const seen = (room: ReturnType<typeof table>, guest = 0) =>
  gameOf(room.guests[guest].snapshot!)!;

describe("spells in a room", () => {
  it("gives every seat mana on a big board and none on a classic one", () => {
    const room = playing(["Gus", "Ivy"]);
    expect(spellsOf(room).mana).toEqual([MANA.start, MANA.start, MANA.start]);
    expect(seen(room).spells).toEqual(spellsOf(room));

    const classic = table(["Gus"], "easy");
    classic.act({ type: "start", seed: "seed" });
    expect(classic.host.game!.spells).toBeNull();
    expect(snapshotOf(classic.host).game!.spells).toBeNull();
    expect(seen(classic).spells).toBeNull();
  });

  it("sends the spells with the state, and they pass the protocol", () => {
    const room = playing();
    const target = room.host.game!.cards[MIDDLE].id;
    room.act({ type: "cast", spell: "glimpse", tier: 2, target });
    const message = stateMessage(room.host);
    const parsed = parseMessage(JSON.parse(JSON.stringify(message)));
    expect(parsed).toEqual(message);
    expect(spellsOf(room).reveal?.ids).toHaveLength(9);
    expect(seen(room).spells?.reveal).toEqual(spellsOf(room).reveal);
  });

  it("takes a spell only from the player whose turn it is", () => {
    const room = playing();
    const target = room.host.game!.cards[MIDDLE].id;
    expect(room.host.game!.current).toBe(0);

    /* the guest's own rules stop it, and so does the host */
    expect(
      room.send(0, { type: "cast", spell: "glimpse", tier: 1, target })
    ).toEqual([]);
    expect(
      room.cheat(0, { type: "cast", spell: "glimpse", tier: 1, target })
    ).toEqual([]);
    expect(spellsOf(room).count).toBe(0);
    expect(spellsOf(room).mana).toEqual([MANA.start, MANA.start]);

    expect(
      room.act({ type: "cast", spell: "glimpse", tier: 1, target })
    ).toHaveLength(1);
    expect(spellsOf(room).mana).toEqual([0, MANA.start]);
    expect(spellsOf(room).reveal?.ids).toHaveLength(5);
  });

  it("casts for a guest and takes the mana from its seat", () => {
    const room = playing();
    const [[a], [b]] = pairsOf(room.host.game!);
    room.act({ type: "flip", card: a });
    room.act({ type: "flip", card: b });
    room.act({ type: "hideMismatch" });
    expect(room.host.game!.current).toBe(1);

    const target = room.host.game!.cards[MIDDLE].id;
    expect(
      room.send(0, { type: "cast", spell: "echo", tier: 3, target })
    ).toHaveLength(1);
    const twin = pairsOf(room.host.game!)
      .find((pair) => pair.includes(target))!
      .find((id) => id !== target);
    expect(spellsOf(room).echo?.ids).toEqual([twin]);
    expect(spellsOf(room).mana).toEqual([
      MANA.start + MANA.miss,
      MANA.start - 20,
    ]);
    expect(spellsOf(room).last).toMatchObject({ spell: "echo", player: 1 });
    expect(seen(room).spells?.echo).toEqual(spellsOf(room).echo);
  });

  it("checks the mana and the card of a guest's spell itself", () => {
    const room = playing();
    const [[a, twin], [b]] = pairsOf(room.host.game!);
    room.act({ type: "flip", card: a });
    room.act({ type: "flip", card: b });
    room.act({ type: "hideMismatch" });
    const before = room.host.game;

    /* chain costs more than a seat starts with */
    room.cheat(0, { type: "cast", spell: "chain", tier: 1, target: a });
    /* a spell for a card without one, and a card that is not on the board */
    room.cheat(0, { type: "cast", spell: "glimpse", tier: 1 });
    room.cheat(0, { type: "cast", spell: "glimpse", tier: 1, target: "999" });
    room.cheat(0, { type: "cast", spell: "glimpse", tier: 1, target: "x" });
    /* a tier nobody has, and a spell nobody knows */
    room.cheat(0, { type: "cast", spell: "glimpse", tier: 4, target: a });
    room.cheat(0, { type: "cast", spell: "glimpse", tier: 0, target: a });
    room.cheat(0, { type: "cast", spell: "wish", tier: 1, target: a });
    expect(room.host.game).toBe(before);

    /* a card that lies face up can not be the target */
    room.send(0, { type: "flip", card: twin });
    room.cheat(0, { type: "cast", spell: "glimpse", tier: 1, target: twin });
    expect(spellsOf(room).count).toBe(0);
  });

  it("does not let a guest choose what a spell leaves to chance", () => {
    const cast = (extra: Record<string, unknown>) => {
      const room = playing();
      const [[a], [b]] = pairsOf(room.host.game!);
      room.act({ type: "flip", card: a });
      room.act({ type: "flip", card: b });
      room.act({ type: "hideMismatch" });
      const target = room.host.game!.cards[MIDDLE].id;
      room.cheat(0, { type: "cast", spell: "echo", tier: 2, target, ...extra });
      return spellsOf(room).echo;
    };
    const fair = cast({});
    /* the block of four with the twin in it, without the card itself */
    expect(fair?.shape).toBe("block");
    expect(fair?.ids.length).toBeGreaterThanOrEqual(3);
    /* the same seed, cast and time: the same block, whatever the guest adds */
    expect(cast({ roll: 0 })).toEqual(fair);
    expect(cast({ roll: 0.99, now: 5 })).toEqual(fair);
  });

  it("forgives the miss of the seat that put the ward up", () => {
    const room = playing();
    const pairs = pairsOf(room.host.game!);
    /* the host finds a pair: 40 mana, enough for a ward */
    room.act({ type: "flip", card: pairs[0][0] });
    room.act({ type: "flip", card: pairs[0][1] });
    room.act({ type: "cast", spell: "ward", tier: 1 });
    expect(spellsOf(room).wards).toEqual([1, 0]);

    room.act({ type: "flip", card: pairs[1][0] });
    room.act({ type: "flip", card: pairs[2][0] });
    expect(room.host.game!.misses).toBe(0);
    room.act({ type: "hideMismatch" });
    expect(room.host.game!.current).toBe(0);
    expect(spellsOf(room).wards).toEqual([0, 0]);

    /* the next miss counts and passes the turn */
    room.act({ type: "flip", card: pairs[1][0] });
    room.act({ type: "flip", card: pairs[2][0] });
    room.act({ type: "hideMismatch" });
    expect(room.host.game!.current).toBe(1);
    expect(seen(room).current).toBe(1);
  });

  it("finds a pair for the seat that casts Chain Lightning", () => {
    const room = playing();
    const pairs = pairsOf(room.host.game!);
    room.act({ type: "flip", card: pairs[0][0] });
    room.act({ type: "flip", card: pairs[0][1] });
    room.act({ type: "flip", card: pairs[1][0] });
    room.act({ type: "flip", card: pairs[1][1] });
    expect(spellsOf(room).mana[0]).toBeGreaterThanOrEqual(50);

    room.act({ type: "cast", spell: "chain", tier: 1, target: pairs[2][0] });
    expect(room.host.game!.scores).toEqual([3, 0]);
    expect(room.host.game!.owners[pairs[2][1]]).toBe(0);
    /* the guest's page parses it: scores and found cards still add up */
    expect(seen(room).scores).toEqual([3, 0]);
    expect(seen(room).cards.filter(({ matched }) => matched)).toHaveLength(6);
  });

  it("refuses spells that do not fit the board they come with", () => {
    const room = playing();
    const target = room.host.game!.cards[MIDDLE].id;
    room.act({ type: "cast", spell: "glimpse", tier: 1, target });
    const good = JSON.parse(JSON.stringify(stateMessage(room.host)));
    expect(parseMessage(good)).not.toBeNull();

    const broken = (change: (spells: Record<string, unknown>) => void) => {
      const message = JSON.parse(JSON.stringify(good));
      change(message.snapshot.game.spells);
      return parseMessage(message);
    };
    expect(broken((spells) => (spells.mana = [30]))).toBeNull();
    expect(broken((spells) => (spells.mana = [30, 101]))).toBeNull();
    expect(broken((spells) => (spells.mana = [30, -1]))).toBeNull();
    expect(broken((spells) => (spells.wards = [0, 9]))).toBeNull();
    expect(
      broken((spells) => (spells.reveal = { spell: "glimpse" }))
    ).toBeNull();
    expect(
      broken((spells) => {
        spells.reveal = {
          spell: "glimpse",
          ids: ["999"],
          until: 1,
          frozen: false,
        };
      })
    ).toBeNull();
    expect(broken((spells) => (spells.echo = { target: "1" }))).toBeNull();
    expect(broken((spells) => (spells.casts = { wish: 1 }))).toBeNull();
    expect(broken((spells) => (spells.marks = { 999: 1 }))).toBeNull();
    expect(broken((spells) => (spells.last = { spell: "nova" }))).toBeNull();

    /* a big board without spells, and a classic board with them */
    const bare = JSON.parse(JSON.stringify(good));
    bare.snapshot.game.spells = null;
    expect(parseMessage(bare)).toBeNull();
    const classic = table(["Gus"], "easy");
    classic.act({ type: "start", seed: "seed" });
    const odd = JSON.parse(JSON.stringify(stateMessage(classic.host)));
    odd.snapshot.game.spells = good.snapshot.game.spells;
    expect(parseMessage(odd)).toBeNull();
  });

  it("does not answer a game that speaks the older protocol", () => {
    const room = table([]);
    const before = room.host;
    const old = {
      v: PROTOCOL_VERSION - 1,
      room: CODE,
      from: ids[0],
      type: "join",
      n: 1,
      name: "Old",
    };
    expect(parseMessage(old)).toBeNull();
    expect(room.toHost(old)).toEqual([]);
    expect(room.host).toBe(before);
  });
});

describe("spells on a transport", () => {
  beforeEach(() => {
    vi.useFakeTimers();
  });
  afterEach(() => {
    vi.useRealTimers();
  });

  const sessions = () => {
    const hub = createMemoryHub({ instant: true });
    const hosting = createHostSession(hub.connect(), {
      code: CODE,
      difficultyId: "mega",
      deckId: "ghosts",
      id: HOST,
      name: "Hana",
    });
    const guest = createGuestSession(hub.connect(), {
      code: CODE,
      id: ids[0],
      name: "Gus",
    });
    /* the guest sits: its timers for a room that does not answer are done */
    vi.advanceTimersByTime(JOIN_TIMEOUT_MS);
    hosting.deal();
    return { hub, hosting, guest, all: [hosting, guest] };
  };

  it("turns the cards of a spell back on the host's clock, for everybody", () => {
    const { hosting, guest, all } = sessions();
    const game = () => hosting.getView().game!;
    const same = () =>
      all.forEach((session) => expect(session.getView().game).toEqual(game()));
    const target = game().cards[MIDDLE].id;

    guest.cast("glimpse", 1, target);
    expect(game().spells?.reveal).toBeNull();
    hosting.cast("glimpse", 1, target);
    expect(game().spells?.reveal?.ids).toHaveLength(5);
    same();

    /* a card that a spell shows can not be turned */
    hosting.flip(target);
    expect(game().picked).toEqual([]);

    vi.advanceTimersByTime(GLIMPSE_MS[0] - 1);
    expect(game().spells?.reveal).not.toBeNull();
    vi.advanceTimersByTime(1);
    expect(game().spells?.reveal).toBeNull();
    same();
    expect(vi.getTimerCount()).toBe(0);
  });

  it("lets an Echo fade for everybody when nobody plays on", () => {
    const { hosting, guest, all } = sessions();
    const game = () => hosting.getView().game!;
    const pairs = pairsOf(game());
    hosting.flip(pairs[0][0]);
    hosting.flip(pairs[1][0]);
    vi.advanceTimersByTime(SHARED_MISMATCH_DELAY_MS);
    expect(game().current).toBe(1);

    guest.cast("echo", 1, game().cards[MIDDLE].id);
    expect(game().spells?.echo).not.toBeNull();
    expect(game().spells?.mana[1]).toBe(MANA.start - 20);
    all.forEach((session) => expect(session.getView().game).toEqual(game()));

    vi.advanceTimersByTime(ECHO_MS);
    expect(game().spells?.echo).toBeNull();
    all.forEach((session) => expect(session.getView().game).toEqual(game()));
    expect(vi.getTimerCount()).toBe(0);
  });

  it("stops the timers of a spell when the room closes", () => {
    const { hosting, guest } = sessions();
    const target = hosting.getView().game!.cards[MIDDLE].id;
    hosting.cast("glimpse", 3, target);
    expect(hosting.getView().game!.spells?.reveal?.ids).toHaveLength(13);
    hosting.leave();
    guest.leave();
    expect(vi.getTimerCount()).toBe(0);
  });

  it("tells a guest with an older game that there is no such room", () => {
    const hub = createMemoryHub({ instant: true });
    createHostSession(hub.connect(), {
      code: CODE,
      difficultyId: "mega",
      deckId: "ghosts",
      id: HOST,
      name: "Hana",
    });
    /* what the previous version of the game sends to join */
    const wire = hub.connect();
    const heard = vi.fn();
    wire.subscribe(heard);
    wire.send({
      v: PROTOCOL_VERSION - 1,
      room: CODE,
      from: ids[0],
      type: "join",
      n: 1,
      name: "Old",
    } as unknown as RoomMessage);
    vi.advanceTimersByTime(JOIN_TIMEOUT_MS);
    expect(heard).not.toHaveBeenCalled();
  });
});
