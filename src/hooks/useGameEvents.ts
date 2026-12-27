import { useEffect, useRef } from "react";

import { GameEvent, eventsBetween } from "../game/events";
import { IGameState, initialGameState } from "../game/gameReducer";

/* calls the listener for everything that happens in the game, in order */
export const useGameEvents = (
  state: IGameState,
  listener: (event: GameEvent, state: IGameState) => void
) => {
  const previous = useRef<IGameState>(initialGameState);
  const current = useRef(listener);
  current.current = listener;

  const { gameId, cards, picked, current: seat, spells } = state;
  useEffect(() => {
    const events = eventsBetween(previous.current, state);
    previous.current = state;
    events.forEach((event) => current.current(event, state));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [gameId, cards, picked, seat, spells]);
};
