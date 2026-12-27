import React from "react";

import { DIFFICULTIES, Difficulty } from "../../../../game/config";
import {
  IDifficultyStats,
  averageTurns,
  formatTime,
} from "../../../../game/statistics";
import { useMediaQuery } from "../../../../hooks/useMediaQuery";

import { AchievementIcon } from "../AchievementIcon";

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

/* seven boards side by side need all the room the dialog can have */
const NARROW = "(max-width: 839px)";

const CLASSIC = DIFFICULTIES.filter(({ spells }) => !spells);
const BIG = DIFFICULTIES.filter(({ spells }) => spells);

const Records = ({ statistics, empty }: IPanel) => {
  const narrow = useMediaQuery(NARROW);

  if (empty) {
    return (
      <EmptyState title="No records yet">
        Your best time, fewest turns and best score for every board.
      </EmptyState>
    );
  }

  const tables: { caption: string; boards: readonly Difficulty[] }[] = narrow
    ? [
        { caption: "Your best on the classic boards", boards: CLASSIC },
        { caption: "Your best on the big boards, with spells", boards: BIG },
      ]
    : [{ caption: "Your best on every board", boards: DIFFICULTIES }];

  return (
    <div className="statistics-records">
      {tables.map(({ caption, boards }) => (
        <table
          className={`records-table ${boards.length > 4 ? "wide" : ""}`}
          key={caption}
        >
          <caption>{caption}</caption>
          <thead>
            <tr>
              <td />
              {boards.map(({ id, label, rows, cols, spells }) => (
                <th scope="col" className={`board ${id}`} key={id}>
                  <span className="board-name">{label}</span>
                  <span className="board-size">
                    {rows}x{cols}
                    {spells && (
                      <>
                        <AchievementIcon name="wand" />
                        <span className="visually-hidden">, with spells</span>
                      </>
                    )}
                  </span>
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {ROWS.map(({ title, value }) => (
              <tr key={title}>
                <th scope="row">{title}</th>
                {boards.map(({ id }) => (
                  <td className={id} key={id}>
                    {statistics[id].games ? value(statistics[id]) : "—"}
                  </td>
                ))}
              </tr>
            ))}
          </tbody>
        </table>
      ))}
    </div>
  );
};

export default Records;
