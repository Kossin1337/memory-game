import React from "react";

import { getDifficulty } from "../../../../game/config";
import {
  accuracyOf,
  deckLabel,
  formatPercent,
  formatTime,
} from "../../../../game/statistics";

import { Stars } from "../Stars";

import AccuracyChart from "./AccuracyChart";
import EmptyState from "./EmptyState";
import { IPanel } from "./types";

/* enough to see a trend, few enough to tell the games apart */
const CHARTED = 30;

const when = (at: number): string =>
  new Date(at).toLocaleDateString(undefined, {
    day: "numeric",
    month: "short",
  });

const History = ({ statistics, empty }: IPanel) => {
  const { history } = statistics;

  if (empty || !history.length) {
    return (
      <EmptyState title={empty ? "No games yet" : "Nothing here yet"}>
        {empty
          ? "The last 50 games you finish are listed here."
          : "Games from now on are listed here, with their score and stars."}
      </EmptyState>
    );
  }

  return (
    <>
      <section className="statistics-chart">
        <h3>Accuracy</h3>
        <p className="chart-note">Turns that found a pair, game after game.</p>
        <AccuracyChart games={history.slice(0, CHARTED).reverse()} />
      </section>

      <table className="statistics-history">
        <caption>
          {history.length === 1
            ? "Your last game"
            : `Your last ${history.length} games`}
        </caption>
        <thead>
          <tr>
            <th scope="col">Game</th>
            <th scope="col">Turns</th>
            <th scope="col">Accuracy</th>
            <th scope="col">Time</th>
            <th scope="col">Score</th>
            <th scope="col">Stars</th>
          </tr>
        </thead>
        <tbody>
          {history.map((game, index) => (
            <tr key={`${game.at}:${index}`}>
              <th scope="row">
                <span className="game-board">
                  {getDifficulty(game.difficultyId).label}
                  {game.daily && <span className="game-daily">Daily</span>}
                </span>
                <span className="game-when">
                  {when(game.at)}
                  <span className="game-deck"> · {deckLabel(game.deckId)}</span>
                </span>
              </th>
              <td>{game.turns}</td>
              <td>
                {formatPercent(
                  accuracyOf(game.turns - game.misses, game.turns)
                )}
              </td>
              <td>{formatTime(game.timeMs)}</td>
              <td>{game.score}</td>
              <td>
                <Stars count={game.stars} />
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </>
  );
};

export default History;
