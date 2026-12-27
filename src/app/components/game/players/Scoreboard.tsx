import React from "react";

import { IGameState } from "../../../../game/gameReducer";
import { resultHeadline } from "../../../../game/players";

import "./playerColors.scss";
import "./Scoreboard.scss";

interface IScoreboard {
  game: IGameState;
  /* in a room: the seat this tab plays */
  seat?: number;
  /* something the players have to know, shown under whose turn it is */
  note?: string;
}

export const turnText = (game: IGameState, seat?: number): string => {
  const { name } = game.players[game.current];
  if (seat === undefined) return `${name}'s turn`;
  return seat === game.current ? "Your turn" : `Waiting for ${name}`;
};

/* everybody's pairs, and whose turn it is: by colour, by a marker and in words */
const Scoreboard = ({ game, seat, note }: IScoreboard) => {
  const { players, scores, current, away } = game;
  const finished = game.finishedAt !== null;

  return (
    <section
      className={`scoreboard players-${players.length}`}
      aria-label="Players"
    >
      <ol className="score-list">
        {players.map((player, i) => {
          const playing = i === current && !finished;
          const gone = away.includes(i);
          return (
            <li
              key={player.id}
              className={`score ${playing ? "current" : ""} ${
                gone ? "away" : ""
              }`}
              data-player-color={player.color}
              aria-current={playing ? "true" : undefined}
            >
              <span className="score-name">
                <span className="score-text">{player.name}</span>
                {i === seat && <span className="score-you">(you)</span>}
                {gone && <span className="visually-hidden">has left</span>}
              </span>
              <span
                className="score-pairs"
                aria-label={`${scores[i]} ${scores[i] === 1 ? "pair" : "pairs"}`}
              >
                {scores[i]}
              </span>
            </li>
          );
        })}
      </ol>
      {/* read out when it changes, without taking the focus from the board */}
      <p
        className="turn-status"
        role="status"
        aria-live="polite"
        data-player-color={finished ? undefined : players[current].color}
      >
        {finished ? resultHeadline(game) : turnText(game, seat)}
      </p>
      {note && <p className="room-note">{note}</p>}
    </section>
  );
};

export default Scoreboard;
