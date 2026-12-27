import React, { useRef } from "react";

import { IGameState } from "../../../../game/gameReducer";

import { turnText } from "./Scoreboard";

import "./playerColors.scss";
import "./TurnBanner.scss";

interface ITurnBanner {
  game: IGameState;
  /* in a room: the seat this tab plays */
  seat?: number;
}

/*
 * Whose turn it is, thrown over the board for a moment when the turn passes.
 * It takes no clicks, and the same is read out by the scoreboard.
 */
const TurnBanner = ({ game, seat }: ITurnBanner) => {
  const { gameId, current } = game;
  /* a new number for every turn that passes: the banner plays again */
  const shown = useRef({ gameId, current, turn: 0 });
  if (shown.current.gameId !== gameId || shown.current.current !== current) {
    shown.current = { gameId, current, turn: shown.current.turn + 1 };
  }
  if (game.finishedAt !== null) return null;

  return (
    <span
      className="turn-banner"
      key={shown.current.turn}
      data-player-color={game.players[current].color}
      aria-hidden="true"
    >
      {turnText(game, seat)}
    </span>
  );
};

export default TurnBanner;
