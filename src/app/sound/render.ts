import { ISoundOptions, SoundName, volumeToGain } from "./cues";
import { SOUNDS } from "./recipes";
import { ROOM_SECONDS, createBus, startVoice } from "./synth";

/*
 * Renders sounds to samples instead of to the speakers, through the same bus
 * the game plays on. Not part of the app: the "soundlab" e2e scenario bundles
 * this file and measures what comes out (loudness, clipping, clicks).
 */

export { SOUND_NAMES } from "./cues";
export { SOUNDS } from "./recipes";

/*
 * Silence before the sound: to see that it starts from nothing, and because a
 * limiter needs a moment after it is made before it lets everything through.
 */
export const LEAD_IN = 0.25;

export interface IRenderCue {
  sound: SoundName;
  options?: ISoundOptions;
}

/* the same numbers on every run, so a measurement can be repeated */
const seeded = (seed: number) => () => {
  seed = (seed * 16807) % 2147483647;
  return seed / 2147483647;
};

/* one channel of samples: the sounds played together, the room's ring included */
export const renderSounds = async (
  cues: IRenderCue[],
  volume = 1,
  rate = 44100,
  seed = 7
) => {
  const longest = Math.max(
    ...cues.map(
      ({ sound, options }) => SOUNDS[sound].length + (options?.delay ?? 0)
    )
  );
  const seconds = LEAD_IN + longest + ROOM_SECONDS + 0.1;
  const context = new OfflineAudioContext(1, Math.ceil(seconds * rate), rate);
  const random = seeded(seed);
  const bus = createBus(context, volumeToGain(volume), random);

  cues.forEach(({ sound, options = {} }) =>
    startVoice(
      bus,
      SOUNDS[sound],
      LEAD_IN + (options.delay ?? 0),
      options,
      random
    )
  );

  const buffer = await context.startRendering();
  return buffer.getChannelData(0);
};
