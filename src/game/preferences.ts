import {
  DECKS,
  DeckId,
  DIFFICULTIES,
  DifficultyId,
  EFFECTS,
  EffectsId,
  MODES,
  ModeId,
  THEMES,
  ThemeId,
  deckSupports,
  getDeck,
  getDifficulty,
} from "./config";
import {
  IPlayerPreferences,
  defaultPlayerPreferences,
  parsePlayerPreferences,
} from "./players";
import {
  ISoundPreferences,
  defaultSoundPreferences,
  parseSoundPreferences,
} from "./soundPreferences";

export interface IPreferences extends ISoundPreferences, IPlayerPreferences {
  difficultyId: DifficultyId;
  deckId: DeckId;
  /* New Game deals another deck the player owns */
  shuffleDecks: boolean;
  theme: ThemeId;
  mode: ModeId;
  /* animations on the board */
  effects: EffectsId;
}

export const PREFERENCES_KEY = "memory-game:preferences";

export const defaultPreferences: IPreferences = {
  difficultyId: "easy",
  deckId: "ghosts",
  shuffleDecks: false,
  theme: "yellow",
  mode: "dark",
  effects: "wild",
  ...defaultSoundPreferences,
  ...defaultPlayerPreferences(),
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
  /* it used to be a switch: true and false are still read */
  const saved: unknown = stored.effects;
  const effects =
    saved === false
      ? "off"
      : (EFFECTS.find((id) => id === saved) ?? defaultPreferences.effects);

  if (!deckSupports(getDeck(deckId), getDifficulty(difficultyId))) {
    deckId = defaultPreferences.deckId;
  }
  return {
    difficultyId,
    deckId,
    shuffleDecks: stored.shuffleDecks === true,
    theme,
    mode,
    effects,
    ...parseSoundPreferences(value),
    ...parsePlayerPreferences(value),
  };
};

/* what "auto" means on this device right now */
export const resolveMode = (mode: ModeId, prefersLight: boolean) =>
  mode === "auto" ? (prefersLight ? "light" : "dark") : mode;
