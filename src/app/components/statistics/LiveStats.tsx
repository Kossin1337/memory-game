import React from "react";

import { dailyDay } from "../../../game/daily";
import { IGameState } from "../../../game/gameReducer";
import {
  accuracyOf,
  formatPercent,
  formatTime,
} from "../../../game/statistics";
import { formatClock, useGameClock } from "../../../hooks/useGameClock";

import "./LiveStats.scss";

interface ILiveStats {
  game: IGameState;
  /* games with more players have a scoreboard instead */
  solo?: boolean;
}

const STOPPED = { startedAt: null, finishedAt: null, pausedAt: null };

/* the numbers of the game on the board, while it is being played */
const LiveStats = ({ game, solo = true }: ILiveStats) => {
  const time = useGameClock(solo ? game : STOPPED);
  if (!solo) return null;

  const { turns, misses, streak, seed, finishedAt } = game;

  return (
    <div className="live-stats" role="group" aria-label="This game">
      {dailyDay(seed) !== null && <span className="live-chip">Daily</span>}
      <span className="live-stat">
        <span className="live-label">Time</span>
        {/* the final time is rounded, like everywhere else it is shown */}
        <span className="live-value">
          {finishedAt === null ? formatClock(time) : formatTime(time)}
        </span>
      </span>
      <span className="live-stat">
        <span className="live-label">Accuracy</span>
        <span className="live-value">
          {formatPercent(accuracyOf(turns - misses, turns))}
        </span>
      </span>
      <span className="live-stat">
        <span className="live-label">Streak</span>
        <span className="live-value">x{streak}</span>
      </span>
    </div>
  );
};

export default LiveStats;
