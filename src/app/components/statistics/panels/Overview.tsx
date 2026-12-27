import React from "react";
import Image from "next/image";

import { DECKS, DIFFICULTIES } from "../../../../game/config";
import { formatDay, liveRun, dayKey } from "../../../../game/days";
import {
  boardLabel,
  deckLabel,
  formatDuration,
  formatPercent,
  overviewOf,
} from "../../../../game/statistics";

import DailyStrip from "./DailyStrip";
import EmptyState from "./EmptyState";
import MeterList from "./MeterList";
import { IPanel } from "./types";

const plural = (count: number, word: string) =>
  `${count} ${word}${count === 1 ? "" : "s"}`;

const Overview = ({ statistics, today, empty }: IPanel) => {
  if (empty) {
    return (
      <EmptyState title="No games yet">
        Finish a game and your numbers show up here.
      </EmptyState>
    );
  }

  const overview = overviewOf(statistics);
  const { days, daily, firstGameAt, multiplayerGames } = statistics;
  const run = today === null ? days.current : liveRun(days, today);
  const favourite = DECKS.find(({ id }) => id === overview.favouriteDeck);
  const since = firstGameAt === null ? null : dayKey(firstGameAt);

  const tiles = [
    {
      label: "Games",
      value: overview.games,
      note: `${plural(days.days, "day")} played`,
    },
    {
      label: "Time played",
      value: overview.timeMs ? formatDuration(overview.timeMs) : "—",
      note: `${plural(overview.turns, "turn")}`,
    },
    {
      label: "Accuracy",
      value: formatPercent(overview.accuracy),
      note: `${plural(overview.pairs, "pair")} found`,
    },
    {
      label: "Longest streak",
      value: `x${overview.longestStreak}`,
      note: "matches in a row",
    },
    {
      label: "Days in a row",
      value: run,
      note: `best: ${days.longest}`,
    },
    {
      label: "Best score",
      value: overview.bestScore || "—",
      note: `${plural(overview.threeStarGames, "game")} with 3 stars`,
    },
    {
      label: "Daily challenges",
      value: daily.run.days,
      note: `best run: ${plural(daily.run.longest, "day")}`,
    },
  ];

  return (
    <>
      <ul className="statistics-tiles">
        {tiles.map(({ label, value, note }) => (
          <li className="tile" key={label}>
            <span className="tile-label">{label}</span>
            <span className="tile-value">{value}</span>
            <span className="tile-note">{note}</span>
          </li>
        ))}
        <li className="tile deck">
          <span className="tile-label">Favourite deck</span>
          <span className="tile-value">
            {overview.favouriteDeck === null
              ? "—"
              : deckLabel(overview.favouriteDeck)}
          </span>
          <span className="tile-note">
            {plural(
              statistics.decks[overview.favouriteDeck ?? ""] ?? 0,
              "game"
            )}
          </span>
          {favourite && (
            <Image src={favourite.images[0]} width={44} height={44} alt="" />
          )}
        </li>
      </ul>

      <div className="statistics-meters">
        <MeterList
          title="Games by board"
          rows={DIFFICULTIES.map(({ id }) => ({
            id,
            label: boardLabel(id),
            value: statistics[id].games,
          }))}
        />
        <MeterList
          title="Games by deck"
          rows={DECKS.map(({ id, label }) => ({
            id,
            label,
            value: statistics.decks[id] ?? 0,
          }))}
        />
      </div>

      {today !== null && <DailyStrip today={today} results={daily.results} />}

      <p className="statistics-footnote">
        {since !== null && `Playing since ${formatDay(since)}. `}
        {multiplayerGames > 0 &&
          `${plural(multiplayerGames, "game")} with more players, not counted here.`}
      </p>
    </>
  );
};

export default Overview;
