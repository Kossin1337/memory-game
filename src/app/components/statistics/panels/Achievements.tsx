import React from "react";

import { ACHIEVEMENTS, evaluate } from "../../../../game/achievements";
import { dayKey, formatDay } from "../../../../game/days";

import { AchievementIcon } from "../AchievementIcon";

import { IPanel } from "./types";

const Achievements = ({ statistics }: IPanel) => {
  const { unlocked, progress } = evaluate(statistics);

  const unlockedOn = (id: string): string => {
    const day = dayKey(statistics.achievements[id] ?? NaN);
    /* earned by old numbers, before anybody kept the date */
    return day === null || !statistics.achievements[id]
      ? "Unlocked"
      : `Unlocked ${formatDay(day)}`;
  };

  return (
    <>
      <div className="achievements-summary">
        <p>
          <strong>{unlocked.length}</strong> of {ACHIEVEMENTS.length} unlocked
        </p>
        <span className="meter-track" aria-hidden="true">
          <span
            className="meter-bar"
            style={{
              width: `${(unlocked.length / ACHIEVEMENTS.length) * 100}%`,
            }}
          />
        </span>
      </div>

      <ul className="achievements">
        {ACHIEVEMENTS.map(({ id, title, description, icon, tier }) => {
          const done = unlocked.includes(id);
          const { value, target } = progress[id];

          return (
            <li
              className={`achievement ${done ? "unlocked" : "locked"}`}
              key={id}
            >
              <span className="achievement-badge">
                <AchievementIcon name={icon} />
                <span className="achievement-tier" aria-hidden="true">
                  {"•".repeat(tier)}
                </span>
              </span>
              <span className="achievement-text">
                <span className="achievement-title">{title}</span>
                <span className="achievement-description">{description}</span>
                {done ? (
                  <span className="achievement-state">{unlockedOn(id)}</span>
                ) : target > 1 ? (
                  <span className="achievement-progress">
                    <span className="meter-track" aria-hidden="true">
                      <span
                        className="meter-bar"
                        style={{ width: `${(value / target) * 100}%` }}
                      />
                    </span>
                    <span className="achievement-state">
                      {value} / {target}
                    </span>
                  </span>
                ) : (
                  <span className="achievement-state">Locked</span>
                )}
              </span>
            </li>
          );
        })}
      </ul>
    </>
  );
};

export default Achievements;
