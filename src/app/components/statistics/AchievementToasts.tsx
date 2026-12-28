import React, { useEffect, useState } from "react";

import {
  IAchievement,
  getAchievement,
  rarityTitle,
} from "../../../game/achievements";
import { CELEBRATION_MS, ICelebration } from "../../../hooks/useRewards";

import { play } from "../../sound/engine";
import { Sparks } from "../wallet/Sparks";

import { AchievementIcon } from "./AchievementIcon";

import "./AchievementToasts.scss";

/* after the fanfare of the win, not into it */
const JINGLE_MS = 1900;
const MOST = 2;
/* in the middle of a game there is a board to see: one, and a short one */
const MOST_IN_PLAY = 1;

interface IAchievementToasts {
  celebration: ICelebration;
}

/* says what was unlocked and paid, on top of everything and in nobody's way */
const AchievementToasts = ({ celebration }: IAchievementToasts) => {
  const [shown, setShown] = useState<ICelebration | null>(null);

  useEffect(() => {
    if (celebration.key === 0) return;
    setShown(celebration);

    const timeout = setTimeout(() => setShown(null), CELEBRATION_MS);
    const jingle = setTimeout(
      () => play("achievement"),
      celebration.afterGame ? JINGLE_MS : 0
    );
    return () => {
      clearTimeout(timeout);
      clearTimeout(jingle);
    };
  }, [celebration]);

  /* the rarest first: a legendary one is never the one left out */
  const achievements = (shown?.awards ?? [])
    .map(getAchievement)
    .filter((item): item is IAchievement => item !== undefined)
    .sort(
      (a, b) =>
        Number(b.rarity === "legendary") - Number(a.rarity === "legendary")
    );
  const brief = shown !== null && !shown.afterGame;
  const most = brief ? MOST_IN_PLAY : MOST;
  const more = achievements.length - most;
  const backPay = shown?.backPay ?? 0;

  /* the region is always there: a screen reader only reads what is added */
  return (
    <div
      className={`achievement-toasts ${brief ? "brief" : ""}`.trim()}
      role="status"
      aria-live="polite"
    >
      {achievements
        .slice(0, most)
        .map(({ id, title, icon, rarity, reward }) => (
          <div className={`achievement-toast ${rarity}`} key={id}>
            <span className="toast-badge">
              <AchievementIcon name={icon} />
            </span>
            <span className="toast-text">
              <span className="toast-label">
                {rarity === "legendary"
                  ? "Legendary award unlocked"
                  : "Award unlocked"}
              </span>
              <span className="toast-title">{title}</span>
              <span className="toast-reward">
                <span className="toast-rarity">{rarityTitle(rarity)}</span>
                {!shown?.unpaid.includes(id) && <Sparks amount={reward} gain />}
              </span>
            </span>
          </div>
        ))}
      {more > 0 && (
        <div className="achievement-toast more">
          <span className="toast-label">and {more} more</span>
        </div>
      )}
      {backPay > 0 && (
        <div className="achievement-toast back-pay">
          <span className="toast-text">
            <span className="toast-label">For awards you already had</span>
            <span className="toast-title">
              <Sparks amount={backPay} gain />
            </span>
          </span>
        </div>
      )}
    </div>
  );
};

export default AchievementToasts;
