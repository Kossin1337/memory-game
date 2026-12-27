import { useCallback, useEffect, useMemo, useRef, useState } from "react";

import { DeckId, DifficultyId } from "../game/config";
import { IGameState } from "../game/gameReducer";
import { createPlayerId, createRoomCode } from "../game/multiplayer/protocol";
import {
  IRoomSession,
  IRoomView,
  createGuestSession,
  createHostSession,
} from "../game/multiplayer/session";
import { createBroadcastTransport } from "../game/multiplayer/transport";
import { IPlayerSetup } from "../game/players";

/* how often a guest asks the host for the state while its tab is looked at */
const SYNC_EVERY_MS = 4000;

/*
 * A room shared with other tabs and windows of this browser: this tab plays
 * one of its players. The room itself is in src/game/multiplayer, this only
 * connects one to React and to the page.
 */
export const useRoom = () => {
  const [session, setSession] = useState<IRoomSession | null>(null);
  const [view, setView] = useState<IRoomView | null>(null);
  const current = useRef<IRoomSession | null>(null);
  /* rooms this tab has been in, see the game ids below */
  const rooms = useRef(0);
  /* one player id per tab: a guest that joins again gets its seat back */
  const id = useRef("");

  const enter = useCallback(
    (
      code: string,
      create: (
        transport: NonNullable<ReturnType<typeof createBroadcastTransport>>,
        id: string
      ) => IRoomSession
    ) => {
      const transport = createBroadcastTransport(code);
      if (!transport) return false;

      id.current = id.current || createPlayerId();
      rooms.current++;
      current.current?.leave();
      current.current = create(transport, id.current);
      setSession(current.current);
      return true;
    },
    []
  );

  const create = useCallback(
    (
      { name, color }: IPlayerSetup,
      difficultyId: DifficultyId,
      deckId: DeckId
    ) => {
      const code = createRoomCode();
      return enter(code, (transport, id) =>
        createHostSession(transport, {
          code,
          id,
          name,
          color,
          difficultyId,
          deckId,
        })
      );
    },
    [enter]
  );

  const join = useCallback(
    (code: string, { name, color }: IPlayerSetup) =>
      enter(code, (transport, id) =>
        createGuestSession(transport, { code, id, name, color })
      ),
    [enter]
  );

  useEffect(() => {
    if (!session) {
      setView(null);
      return;
    }
    const sync = () => setView(session.getView());
    sync();
    const stop = session.subscribe(sync);

    /* a closed tab leaves the room: the others do not wait for it */
    const leave = () => session.leave();
    window.addEventListener("pagehide", leave);
    return () => {
      stop();
      window.removeEventListener("pagehide", leave);
    };
  }, [session]);

  const guest = view?.role === "guest" && view.status !== "ended";
  useEffect(() => {
    if (!session || !guest) return;
    const interval = setInterval(() => {
      if (document.visibilityState === "visible") session.sync();
    }, SYNC_EVERY_MS);
    return () => clearInterval(interval);
  }, [session, guest]);

  /* leaves the room, or forgets one that has ended */
  const leave = useCallback(() => {
    current.current?.leave();
    current.current = null;
    setSession(null);
  }, []);

  /*
   * The rounds of a room are numbered from 1, like the games of this tab.
   * Below zero and by room, the ids never meet: everything that goes by the
   * game id (the board, the summary, the statistics) sees a new game.
   */
  const played = view?.game ?? null;
  const game = useMemo<IGameState | null>(
    () =>
      played && {
        ...played,
        gameId: -(rooms.current * 1000 + played.gameId),
      },
    [played]
  );

  return { view, game, session, create, join, leave };
};

export type Room = ReturnType<typeof useRoom>;
