import { GameEvent } from "../../game/events";
import { MANA } from "../../game/spells";

/*
 * What is played when, without any audio: which sounds an event of the game
 * makes, how high a streak sings and what a phone does in the hand. Everything
 * here is pure, the engine and the hook do the rest.
 */

export const SOUND_NAMES = [
  "flip",
  "match",
  "miss",
  "deal",
  "win",
  "shockwave",
  "crackle",
  "click",
  "open",
  "close",
  "blip",
  "turn",
  "achievement",
  /* the five spells, by their ids */
  "glimpse",
  "ward",
  "echo",
  "chain",
  "nova",
  /* a ward takes a miss, a spell can not be paid, mana comes in, a spell grows */
  "forgive",
  "nomana",
  "mana",
  "evolve",
] as const;

export type SoundName = (typeof SOUND_NAMES)[number];

export interface ISoundOptions {
  /* matches in a row, the match climbs with it */
  streak?: number;
  /* cards on the board, a bigger deal flutters longer */
  cards?: number;
  /* whose turn it is, every player has a pitch */
  player?: number;
  /* 0 to 1, on top of the sound's own level */
  gain?: number;
  /* seconds to wait, e.g. until a card has turned */
  delay?: number;
  /* how far a spell has grown, 1 to 3: a higher tier has more to it */
  tier?: number;
  /* 0 to 1, how full the mana meter is */
  fill?: number;
}

export interface ICue {
  sound: SoundName;
  options?: ISoundOptions;
}

/* the multiplayer game adds this one, a game for one never sends it */
export type SoundEvent = GameEvent | { type: "turn"; player?: unknown };

/* the pair is struck once the second card has turned, see boardEffects */
const TURNED = 0.16;
/* the last match is heard before the fanfare starts */
const AFTER_MATCH = 0.5;

/* from this streak on a match sparkles and a phone pulses twice */
export const COMBO = 3;

/*
 * Streaks climb a major pentatonic scale: whatever order the notes come in,
 * they sound good together.
 */
const PENTATONIC = [0, 2, 4, 7, 9];
export const LADDER_BASE = 392;
/* two octaves up, a longer streak stays on the top step */
export const LADDER_TOP = 10;

export const ladderPitch = (step: number) => {
  const index = Math.max(0, Math.round(step));
  const octave = Math.floor(index / PENTATONIC.length);
  const semitones = octave * 12 + PENTATONIC[index % PENTATONIC.length];
  return LADDER_BASE * Math.pow(2, semitones / 12);
};

export const streakStep = (streak: number) =>
  Math.min(LADDER_TOP, Math.max(0, Math.floor(streak || 0) - 1));

export const streakPitch = (streak: number) => ladderPitch(streakStep(streak));

/* players take turns on four notes that are easy to tell apart */
export const turnPitch = (player: unknown) => {
  const index = typeof player === "number" && isFinite(player) ? player : 0;
  return ladderPitch(3 + (Math.abs(Math.floor(index)) % 4) * 2);
};

export const soundsFor = (event: SoundEvent): ICue[] => {
  switch (event.type) {
    case "deal":
      return [{ sound: "deal", options: { cards: event.cards } }];
    case "flip":
      return [{ sound: "flip" }];
    case "match":
      /* a pair that a spell finds is heard as the spell */
      return event.spell
        ? []
        : [
            {
              sound: "match",
              options: { streak: event.streak, delay: TURNED },
            },
          ];
    case "cast":
      return [{ sound: event.spell, options: { tier: event.tier } }];
    case "forgiven":
      return [{ sound: "forgive", options: { delay: TURNED } }];
    case "mana":
      /* the little a miss gives comes in silently */
      return event.gained >= MANA.match
        ? [
            {
              sound: "mana",
              options: { fill: event.mana / MANA.max, delay: AFTER_MATCH },
            },
          ]
        : [];
    case "miss":
      return [{ sound: "miss", options: { delay: TURNED } }];
    case "win":
      return [{ sound: "win", options: { delay: AFTER_MATCH } }];
    case "turn": {
      const player = typeof event.player === "number" ? event.player : 0;
      return [{ sound: "turn", options: { player, delay: TURNED } }];
    }
    default:
      return [];
  }
};

/* milliseconds on, off, on, ... or nothing at all (a flip would be too much) */
export const hapticFor = (event: SoundEvent): number[] | null => {
  switch (event.type) {
    case "match":
      return event.streak >= COMBO ? [18, 45, 26] : [18];
    case "cast":
      return [24];
    case "forgiven":
      return [10, 40, 10];
    case "miss":
      return [8];
    case "win":
      return [30, 60, 30, 60, 90];
    default:
      return null;
  }
};

export interface IHapticGates {
  /* the setting */
  enabled: boolean;
  /* the device has the api */
  supported: boolean;
  reducedMotion: boolean;
  hidden: boolean;
}

export const mayVibrate = ({
  enabled,
  supported,
  reducedMotion,
  hidden,
}: IHapticGates) => enabled && supported && !reducedMotion && !hidden;

export const clampVolume = (volume: unknown, fallback: number) =>
  typeof volume === "number" && isFinite(volume)
    ? Math.min(1, Math.max(0, volume))
    : fallback;

/* ears hear in ratios: squared, half the slider is about half as loud */
export const volumeToGain = (volume: number) => {
  const clamped = clampVolume(volume, 0);
  return clamped * clamped;
};

/*
 * Keeps at most `limit` voices: adding one more hands back the oldest, which
 * the engine then fades out.
 */
export const createVoicePool = <T>(limit: number) => {
  let voices: T[] = [];
  return {
    add(voice: T): T[] {
      voices.push(voice);
      return voices.length > limit
        ? voices.splice(0, voices.length - limit)
        : [];
    },
    remove(voice: T) {
      voices = voices.filter((other) => other !== voice);
    },
    all: () => voices.slice(),
    get size() {
      return voices.length;
    },
  };
};

/* true at most once every `ms`, for sounds that would otherwise pile up */
export const createRateLimit = (ms: number) => {
  let last = -Infinity;
  return (now: number) => {
    if (now - last < ms) return false;
    last = now;
    return true;
  };
};
