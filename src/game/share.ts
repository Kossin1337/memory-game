import { GameEvent } from "./events";
import { IDailyResult, boardLabel, formatTime } from "./statistics";

/*
 * How a game went, one digit for every pair in the order they were found:
 * the misses since the pair before it, 9 at most. "0" is a match right after
 * a match. It says how the game felt without giving the board away.
 */
export interface IPairPattern {
  found: string;
  missed: number;
}

export const emptyPattern: IPairPattern = { found: "", missed: 0 };

export const trackPattern = (
  pattern: IPairPattern,
  event: GameEvent
): IPairPattern => {
  switch (event.type) {
    case "deal":
      return emptyPattern;
    case "miss":
      return { ...pattern, missed: pattern.missed + 1 };
    case "match":
      return {
        found: pattern.found + String(Math.min(9, pattern.missed)),
        missed: 0,
      };
    default:
      return pattern;
  }
};

const SQUARES = ["🟩", "🟨", "🟥"];

/* green: found at once, yellow: after a miss or two, red: after more */
export const patternSquares = (pattern: string): string =>
  Array.from(pattern, (digit) => {
    const missed = Number(digit);
    return SQUARES[missed === 0 ? 0 : missed <= 2 ? 1 : 2];
  }).join("");

export const starText = (stars: number): string =>
  "★".repeat(stars) + "☆".repeat(Math.max(0, 3 - stars));

/* a few lines to paste into a chat, nothing in it leads anywhere */
export const shareText = (result: IDailyResult): string =>
  [
    `Memory Daily ${result.day}`,
    `${boardLabel(result.difficultyId)} · ${starText(result.stars)}`,
    `${result.turns} turns · ${formatTime(result.timeMs)} · ${result.score} points`,
    patternSquares(result.pattern),
  ]
    .filter(Boolean)
    .join("\n");
