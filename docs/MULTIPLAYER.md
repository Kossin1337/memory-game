# Playing together

Two ways to play with more than one player:

- **On this device**: 2 to 4 players pass one device around.
- **Room**: every player has their own tab or window. Today a room connects
  tabs and windows of **one browser on one device**. There is no server, so a
  room cannot reach another device. The protocol below is written so that
  reaching another device means adding one transport and one small server,
  not changing the game.

## Rules

A turn is two cards. A match scores one pair and the same player goes again.
A miss stays face up for 1.2 s (`SHARED_MISMATCH_DELAY_MS`), turns back, and
the turn passes to the next seat. The game ends when every pair is found. Most
pairs wins, equal scores share the place.

All of this lives in `src/game/gameReducer.ts`, the same pure reducer that
runs a solo game. With one player it behaves as it always did (the tests
replay random solo games against a copy of the old reducer). With more
players the state also holds `players`, `current`, `scores`, `playerTurns`,
`playerStreaks`, `owners` (who found which card) and `away` (seats that are
skipped). `streak` is the run of the player whose turn it is.

## Where the code is

| File                                | What it is                                            |
| ----------------------------------- | ----------------------------------------------------- |
| `src/game/players.ts`               | names, colours, saved players, ranking, ties          |
| `src/game/multiplayer/protocol.ts`  | message types, room codes, `parseMessage`             |
| `src/game/multiplayer/room.ts`      | the host and the guest as pure functions              |
| `src/game/multiplayer/transport.ts` | `RoomTransport`, in-memory hub, `BroadcastChannel`    |
| `src/game/multiplayer/session.ts`   | a room on a transport with timers                     |
| `src/hooks/useRoom.ts`              | the room of this tab, for React                       |
| `src/hooks/useTable.ts`             | picks the game on screen: this device's or the room's |

Everything in `src/game` is pure and has no React and no browser API, except
`createBroadcastTransport`.

## Authority

The **host** is the player who created the room. The host holds the one true
game state and is the only one who changes it. **Guests** never change the
game. They send what they would like to do (an intent), the host checks it,
applies it with `gameReducer`, and sends the whole room to everybody.

A guest draws only what the host last sent. A guest does not flip its own
card first and wait for a confirmation, so two tabs can never disagree.

## Messages

Every message is a plain JSON object with this envelope:

```ts
{ v: 2, room: "BKFX", from: "<player id>", type: "..." }
```

- `v` is `PROTOCOL_VERSION`, 2 since rooms know spells. A message with another
  version is dropped: a tab with an older game gets no answer and says, after
  the usual wait, that there is no room with the code.
- `room` is the room code: 4 letters out of `BCDFGHJKLMNPQRSTVWXZ`.
- `from` is the sender's player id: 6 to 36 letters, digits or dashes, made
  once per tab.

### From a guest to the host

Each carries `n`, a number that only grows per sender.

| `type`   | Fields                     | Meaning                                            |
| -------- | -------------------------- | -------------------------------------------------- |
| `join`   | `name`, `color?`           | take a seat, or come back to the seat of this id   |
| `leave`  |                            | give the seat up                                   |
| `flip`   | `card`                     | turn this card (a card id)                         |
| `cast`   | `spell`, `tier`, `target?` | cast this spell, on this card if it needs one      |
| `rename` | `name`                     | change my name                                     |
| `again`  |                            | deal the next game (only once a game is over)      |
| `sync`   |                            | send me the state again (also: is the host there?) |

### From the host to everybody

| `type`   | Fields            | Meaning                                       |
| -------- | ----------------- | --------------------------------------------- |
| `state`  | `seq`, `snapshot` | the whole room, `seq` grows with every change |
| `reject` | `to`, `reason`    | no seat for `to`: `full` or `started`         |
| `closed` | `reason`          | the room is gone: `host-left`                 |

### The snapshot

```ts
{
  phase: "lobby" | "playing",
  hostId,
  seats: [{ id, name, color, connected }],   // in turn order
  difficultyId, deckId,
  game: null | {
    round, seed,
    picked, owners,                          // card ids
    current, scores, playerTurns, playerStreaks,
    turns, streak, bestStreak, misses,
    startedAt, finishedAt,                   // on the clock of the host
    spells: null | {                         // null on a board without spells
      mana, wards, wardTiers,                // one number a seat
      casts, count, forgiven, forgiving,
      reveal: null | { spell, ids, until, frozen },
      echo: null | { target, ids, until, shape, line },
      marks, last
    }
  }
}
```

The snapshot has **no card faces**. Every tab deals the same board itself from
`seed` (`createCards` with `seededRandom(seed)`). That keeps a message small,
and it is also the weak point described under "Known limits".

A snapshot is the full state, never a difference. A guest that missed ten
messages is correct again after the next one.

## What is checked

`parseMessage(unknown)` is the only way a message enters a room. It accepts
exactly the shapes above and builds a new object from the fields it knows, so
unknown fields never travel further. It rejects, among others: a wrong
version, a malformed code or id, a typed name longer than 48 characters, a
seat name that is not already clean (control characters, more than 12
characters, outer spaces), a colour outside the palette, numbers that are not
safe non-negative integers, an unknown difficulty or deck, a deck too small
for the board, more than 4 seats, two seats with one id, a host that has no
seat, a state that does not come from its own host, scores that do not add up
to the matched cards, and card ids outside the board.

## Spells in a room

A room on a big board has spells, see `src/game/casting.ts`. Mana and wards
are kept per seat in the snapshot. A guest sends `cast` with the spell, the
card and its own tier: how far a spell has evolved is kept in the browser of
each player, there are no accounts, so the host takes the guest's word for a
tier from 1 to 3 and for nothing else. The host checks the turn, the mana and
the card with the same reducer that plays a solo game, picks what a spell
leaves to chance itself (from the seed, the number of casts and its clock)
and ends what a spell shows on its own clock, like a miss. `reveal.ids` and
`echo.ids` are card ids, so a spell tells a guest nothing that the seed has
not told it already.

Whether a player owns a spell is checked in that player's own tab only.

On top of the shape, the **host** checks every intent:

- the room code is its own, and the sender is not the host's own id;
- `n` is higher than the last `n` handled for this sender. A repeated or
  overtaken message is dropped;
- `join`: a known id gets its own seat back (reconnect). A new id gets a seat
  only in the lobby and only while fewer than 4 are taken. The name is cleaned
  and made unique ("Ann" becomes "Ann 2"). The colour asked for is given when
  it is free, otherwise the next free one;
- everything else is ignored unless the sender has a seat;
- `flip`: the seat must be connected, and the reducer refuses the card unless
  it is this seat's turn, the card exists, is face down, and no miss is on
  show;
- `again`: only when the game is over.

A **guest** checks what it hears: the room code, that `state` and `closed`
come from the id it knows as the host, and that `seq` is higher than the last
one. A `closed` from a stranger is ignored. A state without a seat for this
guest means it was removed.

## The room, step by step

```
            create                    start (2+ connected)
  (none) ──────────▶  LOBBY  ───────────────────────────────▶  PLAYING
                        │  ▲                                   │      │
          join / leave  └──┘                 flip, miss, turn  └──────┘
                                             again / start: next round

  host closes or leaves, from any state ──▶  CLOSED  ("The host closed the room.")
```

- **Lobby.** Guests join and leave freely, a leaving guest frees the seat.
  The host can change the board. The fifth player gets `reject: full`.
- **Playing.** Nobody new can join (`reject: started`). A player who leaves
  keeps the seat but is marked `connected: false`. The seat is skipped, the
  pairs they found still count. If it was their turn, their open cards turn
  back and the turn passes. The same id can join again and continue.
- **Next round.** The host can deal at any time. Any connected player can ask
  with `again` once the game is over. Seats of players who left are dropped
  at the next deal. A deal needs two connected players.
- **Closed.** When the host leaves (button, closing the tab), it sends
  `closed` and every guest goes back to a game on their own device with the
  message "The host closed the room." There is no host migration.

A guest that hears nothing for 2 s after `join` reports "No room with this
code is open in this browser." While in a room a guest sends `sync` every
4 s. Without an answer for 2.5 s the scoreboard shows "The host does not
answer."

The miss timer runs on the host. Browsers slow down timers in tabs that are
not visible, so every guest also asks (`sync`) 250 ms after the miss should
have turned back, and the host turns it back when any message arrives after
the delay.

## Adding play across devices

Nothing in the game or the room logic has to change. Three pieces are needed.

### 1. A transport in the browser

Implement `RoomTransport` from `src/game/multiplayer/transport.ts`:

```ts
interface RoomTransport {
  send(message: RoomMessage): void; // to everybody else in the room
  subscribe(listener: (message: unknown) => void): () => void;
  close(): void;
}
```

For a WebSocket: open `wss://<server>/rooms/<code>`, `send` is
`socket.send(JSON.stringify(message))`, `subscribe` hands `JSON.parse` of each
frame to the listener (hand over `null` when parsing throws, the room drops
it), `close` closes the socket. Add reconnecting with a short back-off, and
after every reconnect send `join` again (a guest) or the current state (the
host). Then pass that transport to `createHostSession` or `createGuestSession`
in `useRoom.ts` where `createBroadcastTransport` is used today.

For WebRTC: the data channel is the transport, and a server is still needed
to bring the two browsers together (signalling), plus STUN and usually TURN.
The message format stays the same.

### 2. A server

The smallest server is a **relay**: it keeps a set of sockets per room code
and forwards each frame to the other sockets of that room. It must:

- create a room only on request and make the code itself, so codes cannot be
  squatted. Four letters are 160 000 codes: fine for tabs, too few for the
  internet. Use six or more and expire empty rooms;
- limit frame size (a state message is under 2 kB), message rate per socket,
  sockets per room (4) and rooms per address;
- stamp `from` itself from the connection and drop a frame whose `from`
  differs. Without this any guest can speak as the host;
- use TLS, check the `Origin` header, and send nothing but room frames.

A relay keeps the host-in-a-browser design, so the host can still cheat.

### 3. For fair play: the server is the host

`hostAct` and `hostReceive` in `room.ts` are pure functions without browser
APIs. A Node server can run them unchanged: one `IHostState` per room, each
incoming frame goes through `hostReceive`, the returned `send` list is
broadcast, and the miss timer runs on the server. Then:

- deal with a **secret** seed made on the server (`crypto.randomBytes`), and
  do not put it in the snapshot. Send the face of a card only when it is
  turned: add `faces: Record<cardId, image>` for face-up and matched cards to
  the snapshot and bump `PROTOCOL_VERSION`. `gameOf` in `room.ts` is the one
  place where a guest builds its board;
- the first player is a normal client that owns the lobby (start, board) but
  not the state. If they leave, the room can go on.

### Never trust a client for

- **whose turn it is, and who they are.** Take the seat from the connection,
  not from a field in the message;
- **the board.** A client must not send cards, seeds or scores;
- **time.** `startedAt` and `finishedAt` come from the host's clock, and the
  miss delay is enforced by the host;
- **names.** Clean them again on the receiving side (`cleanPlayerName`). The
  UI renders them as text, never as HTML;
- **shape and size.** Run `parseMessage` on everything, on the server too;
- **order.** Drop what is old by `n` and `seq`.

## Known limits

- **One browser, one device.** `BroadcastChannel` reaches tabs and windows of
  the same browser profile and site. A private window is separate. Where the
  browser has no `BroadcastChannel`, the dialog says "This browser can not
  connect tabs, so there are no rooms here." and playing on one device still
  works.
- **Nothing is saved.** A room lives in the memory of the host's tab. If the
  host reloads or closes the tab, the room is gone and every guest is told.
- **A guest that reloads loses the seat for now.** The protocol lets the same
  player id take its seat back, and the tests cover it, but the tab does not
  keep its id across a reload yet. Storing the id and code in `sessionStorage`
  and joining again on load would finish this.
- **Cheating is possible.** The seed is in every snapshot, so anybody can
  work out the whole board from the developer tools. The host could also send
  any state it likes. Among tabs of one browser this does not matter. Over a
  network it does, and the fix is the server-side host with a secret seed and
  faces sent only when turned, as described above.
- **The room code is not a password.** Anybody who knows it can join while
  the room is in the lobby.
- **A sleeping host.** If the host's tab is in the background for a long time
  the browser may pause it. Guests see "The host does not answer." until it
  is back.
- **Up to 4 players**, one room per tab, no spectators, no chat.

## Next steps

1. Keep the player id and room code in `sessionStorage` so a reload rejoins.
2. A WebSocket transport and the relay server, with the limits listed above.
3. Move the host to the server: secret seed, faces on demand, protocol 2.
4. Host migration or a server-owned lobby, so a room survives its creator.
5. Accounts are a separate job. A room needs only a name and a random id.
   Friends lists, rankings across devices and saved results would need
   sign-in, storage and privacy work that this build does not have.
