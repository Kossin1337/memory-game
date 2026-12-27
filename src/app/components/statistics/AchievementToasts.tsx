import React, { useEffect, useState } from "react";

import { IAchievement, getAchievement } from "../../../game/achievements";

import { play } from "../../sound/engine";

import { AchievementIcon } from "./AchievementIcon";
import { useStatisticsContext } from "./StatisticsContext";

import "./AchievementToasts.scss";

/* keep in sync with the animation in AchievementToasts.scss */
const SHOWN_MS = 6000;
/* after the fanfare of the win, not into it */
const JINGLE_MS = 1900;
const MOST = 2;

/* says what a game unlocked, on top of everything and in nobody's way */
const AchievementToasts = () => {
  const { last } = useStatisticsContext();
  const [shown, setShown] = useState<string[]>([]);

  useEffect(() => {
    const unlocked = last?.unlocked ?? [];
    setShown(unlocked);
    if (!unlocked.length) return;

    const timeout = setTimeout(() => setShown([]), SHOWN_MS);
    const jingle = setTimeout(() => play("achievement"), JINGLE_MS);
    return () => {
      clearTimeout(timeout);
      clearTimeout(jingle);
    };
  }, [last]);

  const achievements = shown
    .map(getAchievement)
    .filter((item): item is IAchievement => item !== undefined);
  const more = achievements.length - MOST;

  /* the region is always there: a screen reader only reads what is added */
  return (
    <div className="achievement-toasts" role="status" aria-live="polite">
      {achievements.slice(0, MOST).map(({ id, title, icon }) => (
        <div className="achievement-toast" key={id}>
          <AchievementIcon name={icon} />
          <span className="toast-text">
            <span className="toast-label">Achievement unlocked</span>
            <span className="toast-title">{title}</span>
          </span>
        </div>
      ))}
      {more > 0 && (
        <div className="achievement-toast more">
          <span className="toast-label">and {more} more</span>
        </div>
      )}
    </div>
  );
};

export default AchievementToasts;
