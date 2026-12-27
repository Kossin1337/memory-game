import React from "react";

import { DIFFICULTIES } from "../../../../game/config";
import {
  IDifficultyStats,
  averageTurns,
  formatTime,
} from "../../../../game/statistics";

import EmptyState from "./EmptyState";
import { IPanel } from "./types";

const ROWS: { title: string; value: (stats: IDifficultyStats) => string }[] = [
  { title: "Games", value: ({ games }) => String(games) },
  { title: "Best time", value: ({ bestTimeMs }) => formatTime(bestTimeMs) },
  { title: "Fewest turns", value: ({ bestTurns }) => String(bestTurns ?? "—") },
  { title: "Average turns", value: averageTurns },
  { title: "Best score", value: ({ bestScore }) => String(bestScore || "—") },
  {
    title: "Best streak",
    value: ({ bestStreak }) => (bestStreak ? `x${bestStreak}` : "—"),
  },
  {
    title: "3-star games",
    value: ({ threeStarGames }) => String(threeStarGames),
  },
  {
    title: "Games without a miss",
    value: ({ perfectGames }) => String(perfectGames),
  },
];

const Records = ({ statistics, empty }: IPanel) => {
  if (empty) {
    return (
      <EmptyState title="No records yet">
        Your best time, fewest turns and best score for every board.
      </EmptyState>
    );
  }

  return (
    <table className="statistics-records">
      <caption>Your best on every board</caption>
      <thead>
        <tr>
          <td />
          {DIFFICULTIES.map(({ id, label, rows, cols }) => (
            <th scope="col" className={`board ${id}`} key={id}>
              <span className="board-name">{label}</span>
              <span className="board-size">
                {rows}x{cols}
              </span>
            </th>
          ))}
        </tr>
      </thead>
      <tbody>
        {ROWS.map(({ title, value }) => (
          <tr key={title}>
            <th scope="row">{title}</th>
            {DIFFICULTIES.map(({ id }) => (
              <td key={id}>
                {statistics[id].games ? value(statistics[id]) : "—"}
              </td>
            ))}
          </tr>
        ))}
      </tbody>
    </table>
  );
};

export default Records;
