import React from "react";

import { getAchievement } from "../../../game/achievements";
import { dailyDay } from "../../../game/daily";
import { formatDay, liveRun } from "../../../game/days";
import { starLimits } from "../../../game/score";
import { accuracyOf, formatPercent } from "../../../game/statistics";

import { AchievementIcon } from "./AchievementIcon";
import ShareButton from "./ShareButton";
import { Stars } from "./Stars";
import { useStatisticsContext } from "./StatisticsContext";

import "./ResultDetails.scss";

const days = (count: number) => `${count} ${count === 1 ? "day" : "days"}`;

/* the part of the win summary that knows about scores and records */
const ResultDetails = () => {
  const { recorded, statistics, today } = useStatisticsContext();
  /* games with more players have their own summary */
  if (!recorded || recorded.kind === "multiplayer") return null;

  const { result, score, stars, records, unlocked, kind } = recorded;
  const { pairs, turns, misses, bestStreak } = result;
  const limits = starLimits(pairs);
  const next = stars === 3 ? null : stars === 2 ? limits.three : limits.two;

  const fallen = [
    records.time && "Best time",
    records.turns && "Fewest turns",
    records.score && "Best score",
  ].filter((name): name is string => !!name);

  const day = dailyDay(result.seed);
  const saved = statistics.daily.results.find((entry) => entry.day === day);
  const run = liveRun(statistics.daily.run, today ?? day ?? "");

  return (
    <div className="result-details">
      <div className="result-rating">
        <Stars count={stars} animated />
        <span className="result-score">
          <span className="score-label">Score</span>
          <span className="score-value">{score}</span>
        </span>
      </div>

      <dl className="result-numbers">
        <div>
          <dt>Misses</dt>
          <dd>{misses}</dd>
        </div>
        <div>
          <dt>Accuracy</dt>
          <dd>{formatPercent(accuracyOf(pairs, turns))}</dd>
        </div>
        <div>
          <dt>Best streak</dt>
          <dd>x{bestStreak}</dd>
        </div>
      </dl>
      {next !== null && (
        <p className="result-hint">
          {stars + 1} stars: {next} misses or fewer.
        </p>
      )}

      {fallen.length > 0 && (
        <ul className="result-records" aria-label="New records">
          {fallen.map((name) => (
            <li key={name}>New: {name}</li>
          ))}
        </ul>
      )}

      {unlocked.length > 0 && (
        <div className="result-unlocked">
          <h3>Unlocked</h3>
          <ul>
            {unlocked.map(getAchievement).map(
              (achievement) =>
                achievement && (
                  <li key={achievement.id}>
                    <AchievementIcon name={achievement.icon} />
                    <span className="unlocked-text">
                      <span className="unlocked-title">
                        {achievement.title}
                      </span>
                      <span className="unlocked-description">
                        {achievement.description}
                      </span>
                    </span>
                  </li>
                )
            )}
          </ul>
        </div>
      )}

      {day !== null && (
        <div className="result-daily">
          <h3>Daily challenge · {formatDay(day, true)}</h3>
          <p>
            {kind === "practice"
              ? "A practice round: your first result of the day stays."
              : `Done for today. ${days(run)} in a row.`}
          </p>
          {saved && <ShareButton result={saved} />}
        </div>
      )}
    </div>
  );
};

export default ResultDetails;
