import { IGameResult } from "../src/game/statistics";

/* a finished game, with only what the test is about spelled out */
export const gameResult = (result: Partial<IGameResult> = {}): IGameResult => ({
  difficultyId: "easy",
  deckId: "ghosts",
  pairs: 6,
  turns: 8,
  misses: 2,
  bestStreak: 3,
  timeMs: 30000,
  finishedAt: 0,
  players: 1,
  seed: null,
  ...result,
});
