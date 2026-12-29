import React from "react";

import { dailyChallenge } from "../../../../game/daily";
import { formatDay, liveRun } from "../../../../game/days";
import { DAILY_BONUS, dailyRewardId } from "../../../../game/rewards";
import { boardLabel, deckLabel, formatTime } from "../../../../game/statistics";

import { AchievementIcon } from "../../statistics/AchievementIcon";
import ShareButton from "../../statistics/ShareButton";
import { Stars } from "../../statistics/Stars";
import { useStatisticsContext } from "../../statistics/StatisticsContext";
import { Sparks } from "../../wallet/Sparks";
import { useWalletContext } from "../../wallet/WalletContext";

import "./Daily.scss";

interface IDaily {
  /* the board has been dealt, a drawer can close now */
  onPlay: () => void;
}

/* one board a day, the same for everybody: today's, and how it went */
const Daily = ({ onPlay }: IDaily) => {
  const { statistics, today, playing, startDaily, locked } =
    useStatisticsContext();

  const challenge = today === null ? null : dailyChallenge(today);
  const result = statistics.daily.results.find(({ day }) => day === today);
  const run = today === null ? 0 : liveRun(statistics.daily.run, today);
  /* the bonus of a day is paid once, also when the statistics were reset */
  const { wallet } = useWalletContext();
  const bonus = today !== null && !wallet.paid.includes(dailyRewardId(today));

  const play = () => {
    startDaily();
    onPlay();
  };

  return (
    <section className="daily" aria-label="Daily challenge">
      <div className="daily-header">
        <AchievementIcon name="sun" />
        <h2 className="daily-title">DAILY</h2>
        <span className="daily-date">
          {today === null ? "" : formatDay(today, true)}
        </span>
      </div>
      <p className="daily-board">
        {challenge === null
          ? "\u00a0"
          : `${boardLabel(challenge.difficultyId)} · ${deckLabel(
              challenge.deckId
            )}`}
      </p>

      {result ? (
        <p className="daily-result">
          <Stars count={result.stars} />
          <span>
            {result.turns} turns · {formatTime(result.timeMs)}
          </span>
        </p>
      ) : (
        <p className="daily-result open">
          <span>Not played yet</span>
          {bonus && <Sparks amount={DAILY_BONUS} gain />}
        </p>
      )}
      <p className="daily-run">
        {run > 0
          ? `${run} ${run === 1 ? "day" : "days"} in a row`
          : "Play today to start a run"}
      </p>

      <div className="daily-actions">
        <button
          type="button"
          className="daily-play"
          onClick={play}
          disabled={locked}
        >
          {playing !== null && playing === today
            ? "RESTART"
            : result
              ? "PRACTICE"
              : "PLAY"}
        </button>
        {result && <ShareButton result={result} />}
      </div>
      <p className="daily-note">
        {locked
          ? "Leave the room to play the daily board."
          : result
            ? "Your first result of the day counts."
            : "Same board for everyone. The first finish counts."}
      </p>
    </section>
  );
};

export default Daily;
