import {
  DECKS,
  Deck,
  DeckId,
  DifficultyId,
  deckSupports,
  getDifficulty,
} from "./config";
import { dayNumber, isDay } from "./days";

/* big enough to be a challenge, small enough for a coffee break */
export const DAILY_DIFFICULTY: DifficultyId = "hard";

const PREFIX = "daily-";

export interface IDailyChallenge {
  day: string;
  seed: string;
  difficultyId: DifficultyId;
  deckId: DeckId;
}

export const dailySeed = (day: string): string => `${PREFIX}${day}`;

/* the day a board was dealt for, null when it is not a daily challenge */
export const dailyDay = (seed: string | null | undefined): string | null => {
  if (typeof seed !== "string" || !seed.startsWith(PREFIX)) return null;
  const day = seed.slice(PREFIX.length);
  return isDay(day) ? day : null;
};

/* a small deck can't fill the board */
export const dailyDecks = (): Deck[] => {
  const difficulty = getDifficulty(DAILY_DIFFICULTY);
  const fitting = DECKS.filter((deck) => deckSupports(deck, difficulty));
  return fitting.length ? fitting : [DECKS[0]];
};

/*
 * One board a day, the same on every device: the day is the seed, and the
 * decks take turns in the order they are listed.
 */
export const dailyChallenge = (day: string): IDailyChallenge => {
  const decks = dailyDecks();
  const turn = (dayNumber(day) ?? 0) % decks.length;

  return {
    day,
    seed: dailySeed(day),
    difficultyId: DAILY_DIFFICULTY,
    deckId: decks[(turn + decks.length) % decks.length].id,
  };
};
