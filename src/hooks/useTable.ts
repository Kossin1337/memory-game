import { useEffect, useReducer, useRef, useState } from "react";

import { IPreferences } from "../game/preferences";
import { IPlayerSetup, cleanPlayerName, playersFor } from "../game/players";

import { SpellId } from "../game/spells";

import { useMemoryGame } from "./useMemoryGame";
import { useRoom } from "./useRoom";
import { useSpellTiers } from "./useSpellTiers";

/* what a game in a room needs to know about this tab */
export interface IGameRoom {
  code: string;
  /* the seat this tab plays */
  seat: number;
  /* false while only the host can deal the next game */
  canDeal: boolean;
  /* something the players have to know */
  note?: string;
}

/*
 * Who plays: alone, with others on this device, or in a room with other tabs.
 * Gives the game that is on the board, whichever of them it is, and what the
 * interface needs to choose between them.
 */
export const useTable = (
  local: ReturnType<typeof useMemoryGame>,
  preferences: IPreferences,
  save: (next: IPreferences) => void
) => {
  const room = useRoom();
  const { owns, tierOf } = useSpellTiers();
  const [open, setOpen] = useState<boolean>(false);
  /* counts up to close the drawer when a game starts from the dialog */
  const [started, closeDrawer] = useReducer((count: number) => count + 1, 0);

  const { view, session } = room;
  const active = view && view.status !== "ended" ? view : null;
  const playing = active?.status === "playing";
  const others =
    !!active && active.seats.filter(({ connected }) => connected).length > 1;

  /* a room's game is played through the room, on the same board */
  const game = room.game
    ? {
        ...local,
        ...room.game,
        flip: (id: string) => session?.flip(id),
        cast: (spell: SpellId, target?: string) => {
          if (owns(spell)) session?.cast(spell, tierOf(spell), target);
        },
      }
    : local;

  const dealHere = (next: IPreferences) =>
    local.start(next.difficultyId, next.deckId, undefined, playersFor(next));

  /* a new game, for everybody who plays */
  const deal = (next: IPreferences) => {
    if (active?.role === "host") {
      session?.configure(next.difficultyId, next.deckId);
    }
    if (!playing) return dealHere(next);
    /* a host that everybody has left closes the room and plays on alone */
    if (active?.role === "host" && !others) return room.leave();
    session?.deal();
  };

  /* a new board: a guest only picks the one of its own games */
  const choose = (next: IPreferences) => {
    save(next);
    if (!(playing && active?.role === "guest")) deal(next);
  };

  /* back from a room to a fresh game of this device */
  const shown = room.game !== null;
  const wasShown = useRef(false);
  useEffect(() => {
    if (wasShown.current && !shown) dealHere(preferences);
    wasShown.current = shown;
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [shown]);

  /* every deal of a room puts the board in front */
  const round = room.game?.gameId;
  useEffect(() => {
    if (round === undefined) return;
    setOpen(false);
    closeDrawer();
  }, [round]);

  /* and a room that ends says why, wherever the player is */
  const over = view?.status === "ended" && view.reason !== "left";
  useEffect(() => {
    if (over) setOpen(true);
  }, [over]);

  const setPlayers = (players: IPlayerSetup[]) => {
    const next = { ...preferences, players };
    save(next);
    local.setPlayers(playersFor(next));
  };

  /* the name typed for a room is the name of the first player here */
  const named = (name: string) => {
    const [first, ...rest] = preferences.players;
    const player = { ...first, name: cleanPlayerName(name, 0) };
    setPlayers([player, ...rest]);
    return player;
  };

  const gameRoom: IGameRoom | null =
    active && room.game
      ? {
          code: active.code,
          seat: active.seat,
          canDeal: active.role === "host" || room.game.finishedAt !== null,
          note: active.quiet
            ? "The host does not answer."
            : others
              ? undefined
              : "Everybody else has left.",
        }
      : null;

  return {
    game,
    room: gameRoom,
    deal,
    choose,
    started,
    /* for the PLAYERS section of the sidebar */
    players: {
      playerCount: preferences.playerCount,
      players: preferences.players,
      onChangeCount: (playerCount: number) => {
        const next = { ...preferences, playerCount };
        save(next);
        dealHere(next);
      },
      onChangePlayers: setPlayers,
      onPlayTogether: () => setOpen(true),
      room: active && active.status !== "joining" ? active : null,
      onLeaveRoom: room.leave,
    },
    /* for the Play together dialog */
    dialog: {
      isOpen: open,
      onClose: () => {
        setOpen(false);
        if (view?.status === "ended") room.leave();
      },
      name: preferences.players[0].name,
      room: view,
      onPassAndPlay: (playerCount: number) => {
        const next = { ...preferences, playerCount };
        save(next);
        room.leave();
        dealHere(next);
        setOpen(false);
        closeDrawer();
      },
      onCreate: (name: string) => {
        room.create(named(name), preferences.difficultyId, preferences.deckId);
      },
      onJoin: (code: string, name: string) => {
        room.join(code, named(name));
      },
      onStart: () => session?.deal(),
      onLeave: room.leave,
    },
  };
};
