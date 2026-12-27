import React from "react";

import { formatDay, shiftDay } from "../../../../game/days";
import { starText } from "../../../../game/share";
import { IDailyResult } from "../../../../game/statistics";

interface IDailyStrip {
  today: string;
  results: IDailyResult[];
}

const DAYS = 14;

/* two weeks of daily challenges: which days were played, and how well */
const DailyStrip = ({ today, results }: IDailyStrip) => {
  const days = Array.from({ length: DAYS }, (_, i) => {
    const day = shiftDay(today, i + 1 - DAYS);
    return { day, result: results.find((entry) => entry.day === day) };
  });

  return (
    <section className="daily-strip">
      <h3>Daily challenge, last {DAYS} days</h3>
      <ol>
        {days.map(({ day, result }) => (
          <li
            key={day}
            className={`${result ? "done" : ""} ${day === today ? "today" : ""}`}
          >
            <span className="strip-day" aria-hidden="true">
              {Number(day.slice(-2))}
            </span>
            <span className="strip-stars" aria-hidden="true">
              {result ? starText(result.stars) : "·"}
            </span>
            <span className="visually-hidden">
              {formatDay(day, true)}:{" "}
              {result
                ? `${result.stars} of 3 stars, ${result.turns} turns`
                : "not played"}
            </span>
          </li>
        ))}
      </ol>
    </section>
  );
};

export default DailyStrip;
