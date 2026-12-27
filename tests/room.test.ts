import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { IGameState } from "../src/game/gameReducer";
import { SHARED_MISMATCH_DELAY_MS } from "../src/game/players";
import {
  IEnvelope,
  PROTOCOL_VERSION,
  RoomMessage,
  cleanRoomCode,
  createPlayerId,
  createRoomCode,
  isRoomCode,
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
  NUDGE_AFTER_MS,
  SYNC_TIMEOUT_MS,
  createGuestSession,
  createHostSession,
} from "../src/game/multiplayer/session";
import {
  canBroadcast,
  createBroadcastTransport,
  createMemoryHub,
} from "../src/game/multiplayer/transport";

const CODE = "BKFX";
const HOST = "host-000001";
const ids = ["guest-00001", "guest-00002", "guest-00003", "guest-00004"];

const host = () =>
  createHost({
    code: CODE,
    id: HOST,
    name: "Hana",
    difficultyId: "easy",
    deckId: "ghosts",
  });

/*
 * A host and its guests without a wire: every message is handed over by the
 * test, so it can also be lost, repeated or kept for later.
 */
interface ITable {
  host: IHostState;
  guests: IGuestState[];
  sent: RoomMessage[];
  now: number;
  toHost(message: unknown): RoomMessage[];
  toGuests(message: unknown): void;
  act(action: HostAction): RoomMessage[];
  intent(guest: number, intent: GuestIntent): RoomMessage[];
  send(guest: number, intent: GuestIntent): RoomMessage[];
  cheat(guest: number, fields: Record<string, unknown>): RoomMessage[];
  join(name: string, id?: string): RoomMessage[];
}

const table = (names: string[] = []) => {
  const room: ITable = {
    host: host(),
    guests: [] as IGuestState[],
    /* everything the host has sent, oldest first */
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
    /* what a guest wants, as the messages for the host */
    intent(guest: number, intent: GuestIntent): RoomMessage[] {
      const step = guestSend(room.guests[guest], intent);
      room.guests[guest] = step.state;
      return step.send;
    },
    send(guest: number, intent: GuestIntent): RoomMessage[] {
      return room.intent(guest, intent).flatMap(room.toHost);
    },
    /* a guest that does not play by the rules sends this, with its next number */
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
    join(name: string, id = ids[room.guests.length]): RoomMessage[] {
      room.guests.push(createGuest({ code: CODE, id, name }));
      return room.send(room.guests.length - 1, { type: "join" });
    },
  };
  names.forEach((name) => room.join(name));
  return room;
};

/* the ids of the two cards of every pair, as the host knows them */
const pairsOf = (game: IGameState) => {
  const pairs = new Map<string, string[]>();
  game.cards.forEach(({ src, id }) =>
    pairs.set(src, [...(pairs.get(src) ?? []), id])
  );
  return Array.from(pairs.values());
};

describe("room codes and ids", () => {
  it("makes short codes without vowels", () => {
    for (let i = 0; i < 50; i++) {
      const code = createRoomCode();
      expect(code).toMatch(/^[BCDFGHJKLMNPQRSTVWXZ]{4}$/);
      expect(isRoomCode(code)).toBe(true);
    }
    expect(createRoomCode(() => 0)).toBe("BBBB");
    expect(createRoomCode(() => 0.999)).toBe("ZZZZ");
  });

  it("reads a typed or pasted code", () => {
    expect(cleanRoomCode(" bk-fx ")).toBe("BKFX");
    expect(cleanRoomCode("bkfxqq")).toBe("BKFX");
    expect(isRoomCode("BKF")).toBe(false);
    expect(isRoomCode("BAFX")).toBe(false);
    expect(isRoomCode(1234)).toBe(false);
  });

  it("makes player ids the protocol accepts", () => {
    const id = createPlayerId();
    expect(id).toMatch(/^[a-z0-9]{12}$/);
    expect(
      parseMessage({
        v: PROTOCOL_VERSION,
        room: CODE,
        from: id,
        type: "sync",
        n: 1,
      })
    ).not.toBeNull();
  });
});

describe("parseMessage", () => {
  const head: IEnvelope = { v: PROTOCOL_VERSION, room: CODE, from: ids[0] };

  it("lets every kind of message through, as it was", () => {
    const room = table(["Gus"]);
    room.act({ type: "start", seed: "seed" });
    const [a] = pairsOf(room.host.game!)[0];
    room.act({ type: "flip", card: a });

    const messages: RoomMessage[] = [
      { ...head, type: "join", n: 1, name: "Gus" },
      { ...head, type: "join", n: 1, name: "Gus", color: "teal" },
      { ...head, type: "rename", n: 2, name: "Gustav" },
      { ...head, type: "flip", n: 3, card: "11" },
      { ...head, type: "leave", n: 4 },
      { ...head, type: "sync", n: 5 },
      { ...head, type: "again", n: 6 },
      { ...head, from: HOST, type: "reject", to: ids[1], reason: "full" },
      { ...head, from: HOST, type: "closed", reason: "host-left" },
      stateMessage(host()),
      stateMessage(room.host),
    ];
    messages.forEach((message) =>
      expect(parseMessage(JSON.parse(JSON.stringify(message)))).toEqual(message)
    );
  });

  it("drops fields it does not know", () => {
    expect(
      parseMessage({ ...head, type: "sync", n: 1, admin: true, card: "3" })
    ).toEqual({ ...head, type: "sync", n: 1 });
  });

  it("refuses anything that is not a message", () => {
    const malformed: unknown[] = [
      null,
      undefined,
      "join",
      42,
      [],
      {},
      { ...head },
      { ...head, type: "dance", n: 1 },
      /* another version of the protocol */
      { ...head, v: 1, type: "sync", n: 1 },
      { ...head, v: "1", type: "sync", n: 1 },
      /* not a room, not a player */
      { ...head, room: "bkfx", type: "sync", n: 1 },
      { ...head, room: "BKFXX", type: "sync", n: 1 },
      { ...head, from: "x", type: "sync", n: 1 },
      { ...head, from: "<script>alert(1)</script>", type: "sync", n: 1 },
      { ...head, from: { toString: () => "guest-00001" }, type: "sync", n: 1 },
      /* intents need a number that can be compared */
      { ...head, type: "sync" },
      { ...head, type: "sync", n: -1 },
      { ...head, type: "sync", n: 1.5 },
      { ...head, type: "sync", n: "7" },
      { ...head, type: "sync", n: Infinity },
      { ...head, type: "join", n: 1 },
      { ...head, type: "join", n: 1, name: 7 },
      { ...head, type: "join", n: 1, name: "Gus", color: "gold" },
      { ...head, type: "join", n: 1, name: "x".repeat(500) },
      { ...head, type: "flip", n: 1 },
      { ...head, type: "flip", n: 1, card: 3 },
      { ...head, type: "flip", n: 1, card: "03" },
      { ...head, type: "flip", n: 1, card: "-1" },
      { ...head, type: "flip", n: 1, card: "90" },
      { ...head, type: "flip", n: 1, card: "__proto__" },
      { ...head, type: "reject", to: ids[1], reason: "because" },
      { ...head, type: "reject", reason: "full" },
      { ...head, type: "closed", reason: "bored" },
      { ...head, type: "state", seq: 1 },
      { ...head, type: "state", seq: 1, snapshot: null },
    ];
    malformed.forEach((value) => expect(parseMessage(value)).toBeNull());
  });

  it("refuses a state that does not add up", () => {
    const room = table(["Gus"]);
    room.act({ type: "start", seed: "seed" });
    const [a, b] = pairsOf(room.host.game!)[0];
    room.act({ type: "flip", card: a });
    room.act({ type: "flip", card: b });

    const good = JSON.parse(JSON.stringify(stateMessage(room.host)));
    expect(parseMessage(good)).not.toBeNull();

    /* every one of these changes one thing in a good message */
    const broken: ((message: any) => void)[] = [
      (m) => (m.seq = 0),
      (m) => (m.seq = "2"),
      /* a state is only taken from the host it names */
      (m) => (m.from = ids[0]),
      (m) => (m.snapshot.hostId = "nobody-here"),
      (m) => (m.snapshot.phase = "paused"),
      (m) => (m.snapshot.phase = "lobby"),
      (m) => (m.snapshot.game = null),
      (m) => (m.snapshot.difficultyId = "impossible"),
      (m) => (m.snapshot.deckId = "tarot"),
      /* the small deck can not fill the largest board */
      (m) =>
        Object.assign(m.snapshot, { difficultyId: "ultra", deckId: "drugs" }),
      (m) => (m.snapshot.seats = []),
      (m) => (m.snapshot.seats = "everyone"),
      (m) => m.snapshot.seats.push(m.snapshot.seats[1]),
      (m) =>
        (m.snapshot.seats = Array.from({ length: 5 }, (_, i) => ({
          ...m.snapshot.seats[0],
          id: `player-0000${i}`,
        }))),
      (m) => (m.snapshot.seats[1].color = "gold"),
      (m) => (m.snapshot.seats[1].name = ""),
      (m) => (m.snapshot.seats[1].name = "  padded  "),
      (m) => (m.snapshot.seats[1].name = "far too long to be a name"),
      (m) => (m.snapshot.seats[1].connected = "yes"),
      (m) => (m.snapshot.seats[1].id = "?"),
      (m) => (m.snapshot.game.round = 0),
      (m) => (m.snapshot.game.seed = ""),
      (m) => (m.snapshot.game.seed = 7),
      (m) => (m.snapshot.game.current = 2),
      (m) => (m.snapshot.game.current = -1),
      (m) => (m.snapshot.game.scores = [1]),
      (m) => (m.snapshot.game.scores = [5, 0]),
      (m) => (m.snapshot.game.scores = [1, -0.5]),
      (m) => (m.snapshot.game.playerTurns = null),
      (m) => (m.snapshot.game.playerStreaks = [0, 0, 0]),
      (m) => (m.snapshot.game.turns = NaN),
      (m) => (m.snapshot.game.startedAt = "noon"),
      (m) => (m.snapshot.game.picked = ["0", "1", "2"]),
      (m) => (m.snapshot.game.picked = ["99"]),
      (m) => (m.snapshot.game.picked = ["5", "5"]),
      /* a card is face up because it is picked or because it is matched */
      (m) =>
        (m.snapshot.game.picked = [Object.keys(m.snapshot.game.owners)[0]]),
      (m) => (m.snapshot.game.owners = []),
      (m) => (m.snapshot.game.owners["12"] = 0),
      (m) =>
        (m.snapshot.game.owners[Object.keys(m.snapshot.game.owners)[0]] = 3),
      (m) =>
        delete m.snapshot.game.owners[Object.keys(m.snapshot.game.owners)[0]],
    ];
    broken.forEach((damage, i) => {
      const message = JSON.parse(JSON.stringify(good));
      damage(message);
      expect(parseMessage(message), `case ${i}`).toBeNull();
    });
  });
});

describe("a room", () => {
  it("starts as a lobby with its host", () => {
    const state = host();
    expect(state.phase).toBe("lobby");
    expect(state.seats).toEqual([
      { id: HOST, name: "Hana", color: "blue", connected: true },
    ]);
    expect(snapshotOf(state).game).toBeNull();
  });

  it("seats guests as they join, each with a colour of their own", () => {
    const room = table();
    const answer = room.join("Gus");
    expect(answer).toHaveLength(1);
    expect(answer[0]).toMatchObject({ type: "state", seq: 2 });
    room.join("Ivy");

    expect(room.host.seats.map(({ name }) => name)).toEqual([
      "Hana",
      "Gus",
      "Ivy",
    ]);
    expect(new Set(room.host.seats.map(({ color }) => color)).size).toBe(3);
    /* everybody sees the same room, also who joined after them */
    room.guests.forEach((guest) => {
      expect(guest.status).toBe("joined");
      expect(guest.snapshot).toEqual(snapshotOf(room.host));
    });
  });

  it("gives a player the colour they have at home, unless it is taken", () => {
    const room = table();
    const wish = (name: string, color: "blue" | "teal") => {
      room.guests.push(
        createGuest({ code: CODE, id: ids[room.guests.length], name, color })
      );
      room.send(room.guests.length - 1, { type: "join" });
    };
    wish("Gus", "teal");
    /* the host is blue, and teal has just been given away */
    wish("Ivy", "blue");
    wish("Jo", "teal");
    expect(room.host.seats.map(({ color }) => color)).toEqual([
      "blue",
      "teal",
      "orange",
      "green",
    ]);

    const own = createHost({
      code: CODE,
      id: HOST,
      name: "Hana",
      color: "pink",
      difficultyId: "easy",
      deckId: "ghosts",
    });
    expect(own.seats[0].color).toBe("pink");
  });

  it("tells two players with the same name apart", () => {
    const room = table(["Hana", "hana", "   "]);
    expect(room.host.seats.map(({ name }) => name)).toEqual([
      "Hana",
      "Hana 2",
      "hana 3",
      "Player 4",
    ]);
    /* the guest learns the name it was given */
    expect(room.guests[0].name).toBe("Hana 2");

    room.send(2, { type: "rename", name: "Hana" });
    expect(room.host.seats[3].name).toBe("Hana 4");
  });

  it("is full with four players", () => {
    const room = table(["A", "B", "C"]);
    const answer = room.join("Late");
    expect(answer).toEqual([
      {
        v: PROTOCOL_VERSION,
        room: CODE,
        from: HOST,
        type: "reject",
        to: ids[3],
        reason: "full",
      },
    ]);
    expect(room.host.seats).toHaveLength(4);
    expect(room.guests[3]).toMatchObject({
      status: "rejected",
      reason: "full",
    });
    /* the others are not bothered by somebody else's rejection */
    expect(room.guests[0].status).toBe("joined");
  });

  it("frees the seat of a guest that leaves the lobby", () => {
    const room = table(["Gus", "Ivy"]);
    room.send(0, { type: "leave" });
    expect(room.host.seats.map(({ name }) => name)).toEqual(["Hana", "Ivy"]);
    room.join("Late", ids[3]);
    expect(room.host.seats).toHaveLength(3);
  });

  it("needs two players to start, and the host to start it", () => {
    const room = table();
    expect(room.act({ type: "start", seed: "seed" })).toEqual([]);
    expect(room.host.phase).toBe("lobby");

    room.join("Gus");
    expect(room.act({ type: "start", seed: "" })).toEqual([]);
    room.act({ type: "start", seed: "seed" });
    expect(room.host.phase).toBe("playing");
    expect(room.host.game!.players.map(({ name }) => name)).toEqual([
      "Hana",
      "Gus",
    ]);
    expect(room.guests[0].snapshot!.phase).toBe("playing");
  });

  it("does not let anybody in once the game runs", () => {
    const room = table(["Gus"]);
    room.act({ type: "start", seed: "seed" });
    room.join("Late");
    expect(room.guests[1]).toMatchObject({
      status: "rejected",
      reason: "started",
    });
    expect(room.host.seats).toHaveLength(2);
  });

  it("deals the same board for everybody from the seed", () => {
    const room = table(["Gus", "Ivy"]);
    room.act({ type: "start", seed: "same-for-all" });

    const hosted = room.host.game!;
    room.guests.forEach((guest) => {
      const game = gameOf(guest.snapshot)!;
      expect(game.cards).toEqual(hosted.cards);
      expect(game).toEqual(hosted);
    });
    /* and the snapshot is small: no card faces travel */
    expect(JSON.stringify(room.sent[room.sent.length - 1])).not.toContain(
      ".webp"
    );
  });

  it("only takes a card from the player whose turn it is", () => {
    const room = table(["Gus", "Ivy"]);
    room.act({ type: "start", seed: "seed" });
    const [[a, b], [c]] = pairsOf(room.host.game!);

    /* a guest's own check: nothing is even sent */
    expect(room.intent(0, { type: "flip", card: a })).toEqual([]);
    /* and the host's, for a guest that sends it anyway */
    expect(room.cheat(0, { type: "flip", card: a })).toEqual([]);
    expect(room.host.game!.picked).toEqual([]);

    /* the host misses, then it is the first guest's turn */
    room.act({ type: "flip", card: a });
    room.act({ type: "flip", card: c });
    expect(room.send(0, { type: "flip", card: b })).toEqual([]);
    room.act({ type: "hideMismatch" });
    expect(room.host.game!.current).toBe(1);

    expect(room.act({ type: "flip", card: a })).toEqual([]);
    expect(room.intent(1, { type: "flip", card: a })).toEqual([]);
    room.send(0, { type: "flip", card: a });
    room.send(0, { type: "flip", card: b });
    expect(room.host.game!.scores).toEqual([0, 1, 0]);
    expect(room.host.game!.current).toBe(1);
    room.guests.forEach((guest) =>
      expect(gameOf(guest.snapshot)).toEqual(room.host.game)
    );
  });

  it("refuses cards that can not be turned", () => {
    const room = table(["Gus"]);
    room.act({ type: "start", seed: "seed" });
    const [[a, b]] = pairsOf(room.host.game!);
    room.act({ type: "flip", card: a });
    const seq = room.host.seq;

    expect(room.act({ type: "flip", card: a })).toEqual([]);
    /* the easy board has twelve cards */
    expect(room.act({ type: "flip", card: "12" })).toEqual([]);
    room.act({ type: "flip", card: b });
    expect(room.act({ type: "flip", card: b })).toEqual([]);
    expect(room.host.seq).toBe(seq + 1);
  });

  it("plays a whole game that ends the same for everybody", () => {
    const room = table(["Gus", "Ivy"]);
    room.act({ type: "start", seed: "whole-game" });
    const pairs = pairsOf(room.host.game!);

    /* seat by seat: whoever's turn it is misses once, then finds a pair */
    const flip = (card: string) => {
      const seat = room.host.game!.current;
      room.now += 500;
      if (seat === 0) room.act({ type: "flip", card });
      else room.send(seat - 1, { type: "flip", card });
    };
    pairs.forEach(([a, b], i) => {
      const other = pairs[(i + 1) % pairs.length][0];
      if (i < pairs.length - 1) {
        flip(a);
        flip(other);
        room.act({ type: "hideMismatch" });
      }
      flip(a);
      flip(b);
    });

    const game = room.host.game!;
    expect(game.finishedAt).not.toBeNull();
    expect(game.scores.reduce((sum, pairs) => sum + pairs, 0)).toBe(6);
    expect(game.scores).toEqual([1, 2, 3]);
    room.guests.forEach((guest) =>
      expect(gameOf(guest.snapshot)).toEqual(game)
    );

    /* the host deals again, for the same players */
    room.act({ type: "start", seed: "second-game" });
    expect(room.host.game!.gameId).toBe(2);
    expect(room.host.game!.scores).toEqual([0, 0, 0]);
    expect(gameOf(room.guests[1].snapshot)).toEqual(room.host.game);
  });

  it("deals again for a guest that asks, but only once the game is over", () => {
    const room = table(["Gus", "Ivy"]);
    expect(room.send(0, { type: "again" })).toEqual([]);
    room.act({ type: "start", seed: "seed" });
    expect(room.send(0, { type: "again" })).toEqual([]);
    expect(room.host.game!.gameId).toBe(1);

    for (const [a, b] of pairsOf(room.host.game!)) {
      room.act({ type: "flip", card: a });
      room.act({ type: "flip", card: b });
    }
    expect(room.host.game!.finishedAt).not.toBeNull();

    room.now = 5000;
    room.send(1, { type: "again" });
    expect(room.host.game).toMatchObject({
      gameId: 2,
      seed: "BKFX-2-3uw",
      finishedAt: null,
    });
    room.guests.forEach((guest) =>
      expect(gameOf(guest.snapshot)).toEqual(room.host.game)
    );
    /* the second guest pressed the button too: one new game, not two */
    expect(room.send(0, { type: "again" })).toEqual([]);
    expect(room.host.game!.gameId).toBe(2);
  });

  it("skips the seat of a player who leaves a running game", () => {
    const room = table(["Gus", "Ivy"]);
    room.act({ type: "start", seed: "seed" });
    const [[a], [c]] = pairsOf(room.host.game!);

    room.send(0, { type: "leave" });
    expect(room.host.seats.map(({ connected }) => connected)).toEqual([
      true,
      false,
      true,
    ]);
    expect(room.host.game!.away).toEqual([1]);

    room.act({ type: "flip", card: a });
    room.act({ type: "flip", card: c });
    room.act({ type: "hideMismatch" });
    expect(room.host.game!.current).toBe(2);
    expect(gameOf(room.guests[1].snapshot)).toEqual(room.host.game);

    /* a seat that is gone can not play */
    expect(room.cheat(0, { type: "flip", card: a })).toEqual([]);
  });

  it("passes the turn on when the player whose turn it is leaves", () => {
    const room = table(["Gus", "Ivy"]);
    room.act({ type: "start", seed: "seed" });
    const [[a], [c]] = pairsOf(room.host.game!);
    room.act({ type: "flip", card: a });
    room.act({ type: "flip", card: c });
    room.act({ type: "hideMismatch" });

    room.send(0, { type: "flip", card: a });
    room.send(0, { type: "leave" });
    expect(room.host.game!.current).toBe(2);
    expect(room.host.game!.picked).toEqual([]);
  });

  it("gives a player who comes back the seat they had", () => {
    const room = table(["Gus", "Ivy"]);
    room.act({ type: "start", seed: "seed" });
    room.send(0, { type: "leave" });

    /* a new session with the id of the old one, e.g. after a reload */
    room.guests[0] = createGuest({
      code: CODE,
      id: ids[0],
      name: "Gus",
      n: room.guests[0].n,
    });
    room.send(0, { type: "join" });

    expect(room.host.seats[1]).toMatchObject({ name: "Gus", connected: true });
    expect(room.host.game!.away).toEqual([]);
    expect(room.guests[0].status).toBe("joined");
    expect(gameOf(room.guests[0].snapshot)).toEqual(room.host.game);
  });

  it("leaves out whoever is gone when the next game is dealt", () => {
    const room = table(["Gus", "Ivy"]);
    room.act({ type: "start", seed: "seed" });
    room.send(0, { type: "leave" });
    room.act({ type: "start", seed: "next" });

    expect(room.host.seats.map(({ name }) => name)).toEqual(["Hana", "Ivy"]);
    expect(room.host.game!.players).toHaveLength(2);
    /* a guest that was left out and still listens learns that it is */
    expect(room.guests[0]).toMatchObject({
      status: "closed",
      reason: "removed",
    });
  });

  it("renames a player for everybody, also in a running game", () => {
    const room = table(["Gus"]);
    room.act({ type: "start", seed: "seed" });
    room.send(0, { type: "rename", name: "  Gustav the Great  " });
    room.act({ type: "rename", name: "" });

    expect(room.host.seats.map(({ name }) => name)).toEqual([
      "Player 1",
      "Gustav the G",
    ]);
    expect(room.host.game!.players.map(({ name }) => name)).toEqual([
      "Player 1",
      "Gustav the G",
    ]);
    expect(gameOf(room.guests[0].snapshot)!.players).toEqual(
      room.host.game!.players
    );
    /* a name that stays the same is not news */
    expect(room.send(0, { type: "rename", name: "Gustav the G" })).toEqual([]);
  });

  it("keeps the board of a running game when the next one is chosen", () => {
    const room = table(["Gus"]);
    room.act({ type: "configure", difficultyId: "casual", deckId: "neon" });
    expect(room.guests[0].snapshot).toMatchObject({
      difficultyId: "casual",
      deckId: "neon",
    });
    room.act({ type: "start", seed: "seed" });
    expect(room.host.game!.cards).toHaveLength(20);
    expect(
      room.act({ type: "configure", difficultyId: "easy", deckId: "ghosts" })
    ).toEqual([]);
    const [[a]] = pairsOf(room.host.game!);
    room.act({ type: "flip", card: a });
    expect(gameOf(room.guests[0].snapshot)).toEqual(room.host.game);

    room.act({ type: "start", seed: "next" });
    expect(room.host.game!.cards).toHaveLength(12);
    expect(gameOf(room.guests[0].snapshot)).toEqual(room.host.game);
  });

  it("closes for everybody when the host leaves", () => {
    const room = table(["Gus", "Ivy"]);
    room.act({ type: "start", seed: "seed" });
    const sent = room.act({ type: "close" });

    expect(sent).toEqual([
      {
        v: PROTOCOL_VERSION,
        room: CODE,
        from: HOST,
        type: "closed",
        reason: "host-left",
      },
    ]);
    room.guests.forEach((guest) =>
      expect(guest).toMatchObject({ status: "closed", reason: "host-left" })
    );
    /* a closed room does nothing any more */
    expect(room.act({ type: "start", seed: "again" })).toEqual([]);
    expect(room.join("Late")).toEqual([]);
    expect(guestSend(room.guests[0], { type: "sync" }).send).toEqual([]);
  });

  it("answers a guest that asks for the state", () => {
    const room = table(["Gus"]);
    const seq = room.host.seq;
    const answer = room.send(0, { type: "sync" });
    expect(answer).toEqual([stateMessage(room.host)]);
    expect(room.host.seq).toBe(seq);
    /* strangers get no answer */
    const stranger = {
      v: PROTOCOL_VERSION,
      room: CODE,
      from: ids[3],
      type: "sync",
      n: 1,
    };
    expect(room.toHost(stranger)).toEqual([]);
  });
});

describe("a room on a bad wire", () => {
  it("ignores an intent that arrives twice", () => {
    const room = table(["Gus"]);
    room.act({ type: "start", seed: "seed" });
    const [[a, b], [c]] = pairsOf(room.host.game!);
    room.act({ type: "flip", card: a });
    room.act({ type: "flip", card: c });
    room.act({ type: "hideMismatch" });

    const [first] = room.intent(0, { type: "flip", card: a });
    const [second] = room.intent(0, { type: "flip", card: b });
    room.toHost(first);
    room.toHost(second);
    expect(room.host.game!.scores).toEqual([0, 1]);

    /* the guest goes again: the old flips would be good moves once more */
    const before = room.host;
    expect(room.toHost(first)).toEqual([]);
    expect(room.toHost(second)).toEqual([]);
    expect(room.host.game).toBe(before.game);
    expect(room.host.seq).toBe(before.seq);
  });

  it("drops an intent that was overtaken by a newer one", () => {
    const room = table(["Gus"]);
    const [older] = room.intent(0, { type: "rename", name: "Old name" });
    const [newer] = room.intent(0, { type: "rename", name: "New name" });
    room.toHost(newer);
    room.toHost(older);
    expect(room.host.seats[1].name).toBe("New name");
  });

  it("does not seat a guest again whose late join arrives after the leave", () => {
    const room = table();
    room.guests.push(createGuest({ code: CODE, id: ids[0], name: "Gus" }));
    const [join] = room.intent(0, { type: "join" });
    const [leave] = room.intent(0, { type: "leave" });
    room.toHost(leave);
    room.toHost(join);
    expect(room.host.seats).toHaveLength(1);
  });

  it("keeps the newest state when states arrive out of order or twice", () => {
    const room = table(["Gus"]);
    room.act({ type: "start", seed: "seed" });
    const [[a, b]] = pairsOf(room.host.game!);
    const held: RoomMessage[] = [];
    const deliver = room.toGuests;
    room.toGuests = (message) => held.push(message as RoomMessage);

    room.act({ type: "flip", card: a });
    room.act({ type: "flip", card: b });
    room.toGuests = deliver;
    expect(held).toHaveLength(2);

    /* the second state first, then the first, then both again */
    [held[1], held[0], held[1], held[0]].forEach(room.toGuests);
    expect(room.guests[0].seq).toBe(room.host.seq);
    expect(gameOf(room.guests[0].snapshot)).toEqual(room.host.game);
  });

  it("changes nothing for anything that is not a message", () => {
    const room = table(["Gus"]);
    room.act({ type: "start", seed: "seed" });
    const hostBefore = room.host;
    const guestBefore = room.guests[0];

    const junk: unknown[] = [
      null,
      "flip",
      { type: "flip" },
      {
        v: PROTOCOL_VERSION,
        room: CODE,
        from: ids[0],
        type: "flip",
        n: 5,
        card: "abc",
      },
      {
        v: PROTOCOL_VERSION,
        room: CODE,
        from: ids[0],
        type: "start",
        n: 5,
        seed: "mine",
      },
      { v: 7, room: CODE, from: ids[0], type: "leave", n: 5 },
      { ...stateMessage(room.host), seq: "9" },
      { ...stateMessage(room.host), seq: 99, snapshot: { phase: "lobby" } },
    ];
    junk.forEach((message) => {
      expect(room.toHost(message)).toEqual([]);
      room.toGuests(message);
    });
    expect(room.host).toBe(hostBefore);
    expect(room.guests[0]).toBe(guestBefore);
  });

  it("ignores another room on the same wire", () => {
    const room = table(["Gus"]);
    const other = { ...stateMessage(room.host), room: "ZZZZ", seq: 50 };
    expect(guestReceive(room.guests[0], other)).toBe(room.guests[0]);
    const join = {
      v: PROTOCOL_VERSION,
      room: "ZZZZ",
      from: ids[2],
      type: "join",
      n: 1,
    };
    expect(room.toHost({ ...join, name: "Lost" })).toEqual([]);
    expect(room.host.seats).toHaveLength(2);
  });

  it("does not take the host's word from anybody else", () => {
    const room = table(["Gus", "Ivy"]);
    room.act({ type: "start", seed: "seed" });
    const guest = room.guests[0];

    /* another player says the room is closed, or sends a state of its own */
    const closed = {
      v: PROTOCOL_VERSION,
      room: CODE,
      from: ids[1],
      type: "closed",
    };
    expect(guestReceive(guest, { ...closed, reason: "host-left" })).toBe(guest);
    const fake = createHost({
      code: CODE,
      id: ids[1],
      name: "Ivy",
      difficultyId: "easy",
      deckId: "ghosts",
    });
    const forged = { ...stateMessage({ ...fake, seats: room.host.seats }) };
    expect(guestReceive(guest, { ...forged, seq: 500 })).toBe(guest);

    /* and the host does not take orders in its own name */
    const order = {
      v: PROTOCOL_VERSION,
      room: CODE,
      from: HOST,
      type: "leave",
      n: 1,
    };
    expect(room.toHost(order)).toEqual([]);
    expect(room.toHost(stateMessage(room.host))).toEqual([]);
    expect(room.host.seats[0].connected).toBe(true);
  });

  it("does not let a stranger close a room a guest is still joining", () => {
    const guest = createGuest({ code: CODE, id: ids[0], name: "Gus" });
    const closed = {
      v: PROTOCOL_VERSION,
      room: CODE,
      from: ids[3],
      type: "closed",
    };
    expect(guestReceive(guest, { ...closed, reason: "host-left" })).toBe(guest);
    /* a state without a seat for the guest is not an answer to its join */
    expect(guestReceive(guest, stateMessage(host()))).toBe(guest);
  });

  it("forgets strangers, not players", () => {
    let state = table(["Gus"]).host;
    for (let i = 0; i < 100; i++) {
      const from = `stranger-${String(i).padStart(4, "0")}`;
      const sync = {
        v: PROTOCOL_VERSION,
        room: CODE,
        from,
        type: "sync",
        n: 1,
      };
      state = hostReceive(state, sync, 0).state;
    }
    expect(Object.keys(state.heard).length).toBeLessThanOrEqual(32);
    expect(state.heard[ids[0]]).toBe(1);
  });
});

describe("the game a guest shows", () => {
  it("keeps lists that did not change, so that nothing is told twice", () => {
    const room = table(["Gus"]);
    room.act({ type: "start", seed: "seed" });
    const [[a, b], [c]] = pairsOf(room.host.game!);
    const first = gameOf(room.guests[0].snapshot)!;

    room.act({ type: "flip", card: a });
    room.act({ type: "flip", card: c });
    const missed = gameOf(room.guests[0].snapshot, first)!;
    expect(missed.cards).toBe(first.cards);
    expect(missed.picked).toEqual([a, c]);

    /* a new name while the miss is showing is not a new miss */
    room.act({ type: "rename", name: "Hana B" });
    const renamed = gameOf(room.guests[0].snapshot, missed)!;
    expect(renamed.picked).toBe(missed.picked);
    expect(renamed.cards).toBe(missed.cards);
    expect(renamed.players[0].name).toBe("Hana B");

    room.act({ type: "hideMismatch" });
    room.send(0, { type: "flip", card: a });
    room.send(0, { type: "flip", card: b });
    const matched = gameOf(room.guests[0].snapshot, renamed)!;
    expect(matched.cards).not.toBe(renamed.cards);
    expect(matched.cards.filter((card) => card.matched)).toHaveLength(2);
    expect(matched).toEqual(room.host.game);

    /* a new round is a new deal */
    room.act({ type: "start", seed: "next" });
    const next = gameOf(room.guests[0].snapshot, matched)!;
    expect(next.cards.some((card) => card.matched)).toBe(false);
    expect(next).toEqual(room.host.game);
  });

  it("has no game in the lobby", () => {
    expect(gameOf(null)).toBeNull();
    expect(gameOf(snapshotOf(host()))).toBeNull();
  });
});

describe("rooms on a transport", () => {
  beforeEach(() => {
    vi.useFakeTimers();
  });
  afterEach(() => {
    vi.useRealTimers();
  });

  const options = {
    code: CODE,
    difficultyId: "easy",
    deckId: "ghosts",
  } as const;

  const sessions = (guests: string[]) => {
    const hub = createMemoryHub({ instant: true });
    const hosting = createHostSession(hub.connect(), {
      ...options,
      id: HOST,
      name: "Hana",
    });
    const joined = guests.map((name, i) =>
      createGuestSession(hub.connect(), { code: CODE, id: ids[i], name })
    );
    return { hub, hosting, joined, all: [hosting, ...joined] };
  };

  it("connects three players who see the same room", () => {
    const { hosting, joined, all } = sessions(["Gus", "Ivy"]);
    all.forEach((session) => {
      expect(session.getView().status).toBe("lobby");
      expect(session.getView().seats.map(({ name }) => name)).toEqual([
        "Hana",
        "Gus",
        "Ivy",
      ]);
    });
    expect(hosting.getView()).toMatchObject({ role: "host", seat: 0 });
    expect(joined[1].getView()).toMatchObject({
      role: "guest",
      seat: 2,
      hostId: HOST,
    });
  });

  it("plays a game on three boards that stay the same", () => {
    const { hosting, all } = sessions(["Gus", "Ivy"]);
    const changes = all.map((session) => {
      const count = vi.fn();
      session.subscribe(count);
      return count;
    });
    hosting.deal();
    changes.forEach((count) => expect(count).toHaveBeenCalledTimes(1));

    const game = () => hosting.getView().game!;
    const same = () =>
      all.forEach((session) => expect(session.getView().game).toEqual(game()));
    same();

    const pairs = pairsOf(game());
    pairs.forEach(([a, b], i) => {
      if (i < pairs.length - 1) {
        const seat = game().current;
        /* everybody tries, only the player whose turn it is gets a card */
        all.forEach((session) => session.flip(a));
        expect(game().picked).toEqual([a]);
        all[(seat + 1) % 3].flip(pairs[i + 1][0]);
        expect(game().picked).toEqual([a]);
        all[seat].flip(pairs[i + 1][0]);
        expect(game().picked).toHaveLength(2);
        same();

        /* the miss turns back on the host's clock, for everybody */
        vi.advanceTimersByTime(SHARED_MISMATCH_DELAY_MS - 1);
        expect(game().current).toBe(seat);
        vi.advanceTimersByTime(1);
        expect(game().picked).toEqual([]);
        expect(game().current).toBe((seat + 1) % 3);
        same();
      }
      const seat = game().current;
      all[seat].flip(a);
      all[seat].flip(b);
      expect(game().scores[seat]).toBeGreaterThan(0);
      same();
    });

    expect(game().finishedAt).not.toBeNull();
    expect(game().scores.reduce((sum, pairs) => sum + pairs, 0)).toBe(6);
    expect(vi.getTimerCount()).toBe(0);
  });

  it("tells a guest that there is no room with the code", () => {
    const hub = createMemoryHub({ instant: true });
    const transport = hub.connect();
    const sent = vi.spyOn(transport, "send");
    const lonely = createGuestSession(transport, {
      code: CODE,
      id: ids[0],
      name: "Gus",
    });
    expect(lonely.getView().status).toBe("joining");

    vi.advanceTimersByTime(JOIN_TIMEOUT_MS);
    expect(lonely.getView()).toMatchObject({
      status: "ended",
      reason: "not-found",
    });
    /* it asked twice, and took the question back */
    expect(sent.mock.calls.map(([message]) => message.type)).toEqual([
      "join",
      "join",
      "leave",
    ]);
    expect(vi.getTimerCount()).toBe(0);
  });

  it("lets a guest in whose first question got lost", () => {
    const hub = createMemoryHub();
    const guest = createGuestSession(hub.connect(), {
      code: CODE,
      id: ids[0],
      name: "Gus",
    });
    /* the room opens after the guest has asked */
    hub.queue.length = 0;
    const hosting = createHostSession(hub.connect(), {
      ...options,
      id: HOST,
      name: "Hana",
    });

    vi.advanceTimersByTime(JOIN_TIMEOUT_MS - 1);
    hub.deliver();
    expect(guest.getView().status).toBe("lobby");
    expect(hosting.getView().seats).toHaveLength(2);
    vi.advanceTimersByTime(JOIN_TIMEOUT_MS);
    expect(guest.getView().status).toBe("lobby");
  });

  it("ends for the guests when the host closes the room", () => {
    const { hosting, joined } = sessions(["Gus", "Ivy"]);
    hosting.deal();
    hosting.leave();

    expect(hosting.getView()).toMatchObject({
      status: "ended",
      reason: "left",
    });
    joined.forEach((session) =>
      expect(session.getView()).toMatchObject({
        status: "ended",
        reason: "host-left",
        game: null,
      })
    );
    /* nothing happens after the end */
    joined[0].flip("0");
    hosting.deal();
    expect(hosting.getView().status).toBe("ended");
  });

  it("goes on without a guest that leaves", () => {
    const { hosting, joined } = sessions(["Gus", "Ivy"]);
    hosting.deal();
    joined[0].leave();

    expect(joined[0].getView()).toMatchObject({
      status: "ended",
      reason: "left",
    });
    expect(hosting.getView().seats[1].connected).toBe(false);
    expect(joined[1].getView().game!.away).toEqual([1]);
  });

  it("notices a host that does not answer, and one that answers again", () => {
    const hub = createMemoryHub();
    const hosting = createHostSession(hub.connect(), {
      ...options,
      id: HOST,
      name: "Hana",
    });
    const guest = createGuestSession(hub.connect(), {
      code: CODE,
      id: ids[0],
      name: "Gus",
    });
    hub.deliver();
    expect(guest.getView()).toMatchObject({ status: "lobby", quiet: false });

    /* the question is lost on the way */
    guest.sync();
    hub.queue.length = 0;
    vi.advanceTimersByTime(SYNC_TIMEOUT_MS);
    expect(guest.getView().quiet).toBe(true);

    guest.sync();
    hub.deliver();
    expect(guest.getView().quiet).toBe(false);
    expect(hosting.getView().status).toBe("lobby");

    /* an answer in time is no news at all */
    const news = vi.fn();
    guest.subscribe(news);
    guest.sync();
    hub.deliver();
    vi.advanceTimersByTime(SYNC_TIMEOUT_MS * 2);
    expect(news).not.toHaveBeenCalled();
    expect(guest.getView().quiet).toBe(false);
  });

  it("turns a miss back when the timers of the host are asleep", () => {
    const hub = createMemoryHub({ instant: true });
    /* a tab in the background: its clock runs, its timers do not */
    const asleep = {
      now: () => Date.now(),
      setTimer: () => "never",
      clearTimer: () => undefined,
    };
    const hosting = createHostSession(
      hub.connect(),
      { ...options, id: HOST, name: "Hana" },
      asleep
    );
    const guest = createGuestSession(hub.connect(), {
      code: CODE,
      id: ids[0],
      name: "Gus",
    });
    hosting.deal();
    const game = () => hosting.getView().game!;
    const pairs = pairsOf(game());

    hosting.flip(pairs[0][0]);
    hosting.flip(pairs[1][0]);
    expect(guest.getView().game!.picked).toHaveLength(2);
    vi.advanceTimersByTime(SHARED_MISMATCH_DELAY_MS + NUDGE_AFTER_MS - 1);
    expect(game().picked).toHaveLength(2);

    /* the guest asks, and the answer is the board with the cards back */
    vi.advanceTimersByTime(1);
    expect(game().picked).toEqual([]);
    expect(game().current).toBe(1);
    expect(guest.getView().game).toEqual(game());

    /* a question that comes too early changes nothing */
    guest.flip(pairs[0][0]);
    guest.flip(pairs[1][0]);
    guest.sync();
    expect(game().picked).toHaveLength(2);
    vi.advanceTimersByTime(SHARED_MISMATCH_DELAY_MS + NUDGE_AFTER_MS);
    expect(game().current).toBe(0);
    guest.leave();
    expect(vi.getTimerCount()).toBe(0);
  });

  it("hands a copy over the wire, never the sender's own objects", () => {
    const hub = createMemoryHub();
    const a = hub.connect();
    const b = hub.connect();
    const got: unknown[] = [];
    b.subscribe((message) => got.push(message));
    const own: unknown[] = [];
    a.subscribe((message) => own.push(message));

    const message = stateMessage(host());
    a.send(message);
    expect(got).toEqual([]);
    hub.deliver();
    expect(got).toEqual([message]);
    expect(got[0]).not.toBe(message);
    /* and nothing comes back to the sender */
    expect(own).toEqual([]);

    b.close();
    a.send(message);
    hub.deliver();
    expect(got).toHaveLength(1);
  });

  it("has no channel between tabs where the browser has none", () => {
    expect(canBroadcast()).toBe(typeof BroadcastChannel !== "undefined");
    vi.stubGlobal("BroadcastChannel", undefined);
    expect(canBroadcast()).toBe(false);
    expect(createBroadcastTransport(CODE)).toBeNull();
    vi.unstubAllGlobals();
  });
});

describe("rooms between tabs", () => {
  it("connects two sessions over a BroadcastChannel", async () => {
    if (!canBroadcast()) return;
    const code = createRoomCode();
    const hosting = createHostSession(createBroadcastTransport(code)!, {
      code,
      id: HOST,
      name: "Hana",
      difficultyId: "easy",
      deckId: "ghosts",
    });
    const guest = createGuestSession(createBroadcastTransport(code)!, {
      code,
      id: ids[0],
      name: "Gus",
    });

    await vi.waitFor(() => expect(guest.getView().status).toBe("lobby"));
    hosting.deal();
    await vi.waitFor(() => expect(guest.getView().status).toBe("playing"));
    expect(guest.getView().game).toEqual(hosting.getView().game);

    hosting.leave();
    await vi.waitFor(() =>
      expect(guest.getView()).toMatchObject({
        status: "ended",
        reason: "host-left",
      })
    );
  });
});
