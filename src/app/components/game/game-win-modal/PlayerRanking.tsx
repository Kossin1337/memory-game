import React from "react";

import { IGameState } from "../../../../game/gameReducer";
import { rankPlayers, resultHeadline } from "../../../../game/players";

import "../players/playerColors.scss";
import "./PlayerRanking.scss";

interface IPlayerRanking {
  game: IGameState;
  /* in a room: the seat this tab plays */
  seat?: number;
}

/* who won a game with more than one player, and everybody's pairs */
const PlayerRanking = ({ game, seat }: IPlayerRanking) => {
  return (
    <div className="player-ranking">
      <h2 className="title">{resultHeadline(game)}</h2>
      <ol className="ranking">
        {rankPlayers(game).map(({ seat: i, player, pairs, turns, place }) => (
          <li
            key={player.id}
            className={`rank ${place === 1 ? "winner" : ""}`}
            data-player-color={player.color}
          >
            <span className="place" aria-label={`Place ${place}`}>
              {place}
            </span>
            <span className="name">
              {player.name}
              {i === seat && " (you)"}
            </span>
            <span className="turns">
              {turns} {turns === 1 ? "turn" : "turns"}
            </span>
            <span className="pairs">
              {pairs} {pairs === 1 ? "pair" : "pairs"}
            </span>
          </li>
        ))}
      </ol>
    </div>
  );
};

export default PlayerRanking;
