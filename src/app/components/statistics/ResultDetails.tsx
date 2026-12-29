import React from "react";

import {
  IAchievement,
  getAchievement,
  rarityTitle,
} from "../../../game/achievements";
import { dailyDay } from "../../../game/daily";
import { formatDay, liveRun } from "../../../game/days";
import { starLimits } from "../../../game/score";
import { IGamePayout } from "../../../game/rewards";
import { accuracyOf, formatPercent } from "../../../game/statistics";

import { Sparks } from "../wallet/Sparks";

import { AchievementIcon } from "./AchievementIcon";
import ShareButton from "./ShareButton";
import { Stars } from "./Stars";
import { useStatisticsContext } from "./StatisticsContext";

import "./ResultDetails.scss";

const days = (count: number) => `${count} ${count === 1 ? "day" : "days"}`;

/* what the game paid: the sum, and where it came from */
const Earned = ({ payout }: { payout: IGamePayout }) => {
  const awards = payout.awards.reduce((sum, { amount }) => sum + amount, 0);
  const parts = [
    { name: "Game", amount: payout.game },
    { name: "Daily bonus", amount: payout.daily },
    { name: "Awards", amount: awards },
  ].filter(({ amount }) => amount > 0);
  if (!parts.length) return null;

  return (
    <div className="result-sparks">
      <span className="sparks-earned">
        <span className="sparks-title">Sparks earned</span>
        {parts.length > 1 && (
          <span className="sparks-parts">
            {parts.map(({ name, amount }) => `${name} +${amount}`).join(" · ")}
          </span>
        )}
      </span>
      <Sparks amount={payout.total} gain />
    </div>
  );
};

interface IUnlocked {
  /* ids, and the sparks each one paid when that is known */
  awards: { id: string; amount?: number }[];
}

const Unlocked = ({ awards }: IUnlocked) => {
  const list = awards
    .map(({ id, amount }) => ({ achievement: getAchievement(id), amount }))
    .filter(
      (
        item
      ): item is { achievement: IAchievement; amount: number | undefined } =>
        item.achievement !== undefined
    );
  if (!list.length) return null;

  return (
    <div className="result-unlocked">
      <h3>Unlocked</h3>
      <ul>
        {list.map(({ achievement, amount }) => (
          <li className={achievement.rarity} key={achievement.id}>
            <AchievementIcon name={achievement.icon} />
            <span className="unlocked-text">
              <span className="unlocked-title">{achievement.title}</span>
              <span className="unlocked-description">
                {achievement.description}
              </span>
            </span>
            <span className="unlocked-reward">
              <span className="unlocked-rarity">
                {rarityTitle(achievement.rarity)}
              </span>
              {(amount ?? achievement.reward) > 0 && (
                <Sparks amount={amount ?? achievement.reward} gain />
              )}
            </span>
          </li>
        ))}
      </ul>
    </div>
  );
};

/* the part of the win summary that knows about scores, records and rewards */
const ResultDetails = () => {
  const { recorded, payout, statistics, today } = useStatisticsContext();
  if (!recorded) return null;

  const awards = payout?.awards ?? recorded.unlocked.map((id) => ({ id }));
  /* games with more players have their own summary: only the rewards here */
  if (recorded.kind === "multiplayer") {
    return (
      <div className="result-details shared">
        {payout && <Earned payout={payout} />}
        <Unlocked awards={awards} />
      </div>
    );
  }

  const { result, score, stars, records, kind } = recorded;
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
          <dd>{formatPercent(accuracyOf(turns - misses, turns))}</dd>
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

      {payout && <Earned payout={payout} />}
      <Unlocked awards={awards} />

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
