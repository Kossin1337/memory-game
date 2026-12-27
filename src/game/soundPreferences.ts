/* the part of the preferences that is about sound and vibration */
export interface ISoundPreferences {
  sound: boolean;
  /* 0 to 1 */
  volume: number;
  /* a phone buzzes on a match, a miss and a win */
  haptics: boolean;
}

export const defaultSoundPreferences: ISoundPreferences = {
  sound: true,
  volume: 0.6,
  haptics: true,
};

const flag = (saved: unknown, fallback: boolean) =>
  typeof saved === "boolean" ? saved : fallback;

/* preferences saved before there was sound have none of this: the defaults */
export const parseSoundPreferences = (value: unknown): ISoundPreferences => {
  const stored = (
    typeof value === "object" && value !== null ? value : {}
  ) as Record<string, unknown>;
  const { volume } = stored;

  return {
    sound: flag(stored.sound, defaultSoundPreferences.sound),
    volume:
      typeof volume === "number" && isFinite(volume)
        ? Math.min(1, Math.max(0, volume))
        : defaultSoundPreferences.volume,
    haptics: flag(stored.haptics, defaultSoundPreferences.haptics),
  };
};
