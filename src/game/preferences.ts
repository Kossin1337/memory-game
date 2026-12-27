import {
  DECKS,
  DeckId,
  DIFFICULTIES,
  DifficultyId,
  THEMES,
  ThemeId,
  deckSupports,
  getDeck,
  getDifficulty,
} from "./config";

export interface IPreferences {
  difficultyId: DifficultyId;
  deckId: DeckId;
  theme: ThemeId;
}

export const defaultPreferences: IPreferences = {
  difficultyId: "easy",
  deckId: "ghosts",
  theme: "yellow",
};

export const parsePreferences = (value: unknown): IPreferences => {
  const stored = (value ?? {}) as Partial<IPreferences>;

  const difficultyId =
    DIFFICULTIES.find(({ id }) => id === stored.difficultyId)?.id ??
    defaultPreferences.difficultyId;
  let deckId =
    DECKS.find(({ id }) => id === stored.deckId)?.id ??
    defaultPreferences.deckId;
  const theme =
    THEMES.find((id) => id === stored.theme) ?? defaultPreferences.theme;

  if (!deckSupports(getDeck(deckId), getDifficulty(difficultyId))) {
    deckId = defaultPreferences.deckId;
  }
  return { difficultyId, deckId, theme };
};
