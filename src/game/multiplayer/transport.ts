import { RoomMessage } from "./protocol";

/*
 * How the messages of a room travel. A room only needs these three things, so
 * playing over a network is one more implementation of this, see
 * docs/MULTIPLAYER.md.
 */
export interface RoomTransport {
  /* to everybody else in the room, never back to the sender */
  send(message: RoomMessage): void;
  /* what arrives is unknown on purpose: the room checks every message */
  subscribe(listener: (message: unknown) => void): () => void;
  close(): void;
}

type Listener = (message: unknown) => void;

/* a wire keeps no references: what arrives is a copy */
const copy = (message: unknown): unknown => JSON.parse(JSON.stringify(message));

/*
 * A room inside one page, for tests. Messages wait in the queue until they
 * are delivered, so a test can lose, repeat or reorder them first. With
 * { instant: true } they arrive at once.
 */
export const createMemoryHub = ({ instant = false } = {}) => {
  const ends = new Map<number, Set<Listener>>();
  const queue: { to: number; message: unknown }[] = [];
  let created = 0;

  const hand = (to: number, message: unknown) =>
    Array.from(ends.get(to) ?? []).forEach((listener) => listener(message));

  /* delivers what waits, and what is sent in answer to it */
  const deliver = (count = Infinity) => {
    for (let i = 0; i < count && queue.length; i++) {
      const { to, message } = queue.shift()!;
      hand(to, message);
    }
  };

  const connect = (): RoomTransport => {
    const id = created++;
    ends.set(id, new Set());

    return {
      send(message) {
        if (!ends.has(id)) return;
        Array.from(ends.keys())
          .filter((to) => to !== id)
          .forEach((to) => queue.push({ to, message: copy(message) }));
        if (instant) deliver();
      },
      subscribe(listener) {
        ends.get(id)?.add(listener);
        return () => ends.get(id)?.delete(listener);
      },
      close() {
        ends.delete(id);
      },
    };
  };

  return { connect, deliver, queue };
};

export const canBroadcast = (): boolean =>
  typeof BroadcastChannel !== "undefined";

/*
 * Tabs and windows of one browser, without a server: a channel named after
 * the room code. Null where the browser has no BroadcastChannel.
 */
export const createBroadcastTransport = (
  code: string
): RoomTransport | null => {
  if (!canBroadcast()) return null;
  const channel = new BroadcastChannel(`memory-game:room:${code}`);

  return {
    send(message) {
      try {
        channel.postMessage(message);
      } catch {
        /* a closed channel has nobody to tell */
      }
    },
    subscribe(listener) {
      const handle = (event: MessageEvent) => listener(event.data);
      channel.addEventListener("message", handle);
      return () => channel.removeEventListener("message", handle);
    },
    close() {
      channel.close();
    },
  };
};
