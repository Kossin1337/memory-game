import {
  DECKS,
  DeckId,
  DIFFICULTIES,
  DifficultyId,
  MODES,
  ModeId,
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
  mode: ModeId;
  /* lightning and tilting cards on the board */
  effects: boolean;
}

export const PREFERENCES_KEY = "memory-game:preferences";

export const defaultPreferences: IPreferences = {
  difficultyId: "easy",
  deckId: "ghosts",
  theme: "yellow",
  mode: "dark",
  effects: true,
};

export const parsePreferences = (value: unknown): IPreferences => {
  const stored = (
    typeof value === "object" && value !== null ? value : {}
  ) as Partial<IPreferences>;

  const difficultyId =
    DIFFICULTIES.find(({ id }) => id === stored.difficultyId)?.id ??
    defaultPreferences.difficultyId;
  let deckId =
    DECKS.find(({ id }) => id === stored.deckId)?.id ??
    defaultPreferences.deckId;
  const theme =
    THEMES.find((id) => id === stored.theme) ?? defaultPreferences.theme;
  const mode =
    MODES.find((id) => id === stored.mode) ?? defaultPreferences.mode;
  const effects =
    typeof stored.effects === "boolean"
      ? stored.effects
      : defaultPreferences.effects;

  if (!deckSupports(getDeck(deckId), getDifficulty(difficultyId))) {
    deckId = defaultPreferences.deckId;
  }
  return { difficultyId, deckId, theme, mode, effects };
};

/* what "auto" means on this device right now */
export const resolveMode = (mode: ModeId, prefersLight: boolean) =>
  mode === "auto" ? (prefersLight ? "light" : "dark") : mode;
