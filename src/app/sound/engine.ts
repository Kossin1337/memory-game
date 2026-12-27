import { defaultSoundPreferences } from "../../game/soundPreferences";

import {
  ISoundOptions,
  SoundName,
  createVoicePool,
  volumeToGain,
} from "./cues";
import { SOUNDS } from "./recipes";
import { IBus, IVoice, createBus, startVoice } from "./synth";

/*
 * Every sound of the game is made here, in code, with the Web Audio API: there
 * are no audio files.
 *
 * To add a sound:
 *   1. add its name to SOUND_NAMES in cues.ts,
 *   2. write a recipe in recipes.ts from the kit (osc, noise, filter, gain,
 *      room) and the envelopes of synth.ts, and give it a level and a length
 *      in SOUNDS,
 *   3. play it: `play("name")` from anywhere, or return it from soundsFor in
 *      cues.ts when an event of the game should make it,
 *   4. run the "soundlab" e2e scenario: it renders the sound and checks that
 *      it is audible, does not clip or click and sits right in the mix.
 *
 * There is one AudioContext. Browsers only let it start from a tap, click or
 * key, so it is made by `unlock`, which the app calls on every such gesture.
 * Until then, and on a server or a browser without Web Audio, everything here
 * quietly does nothing.
 */

/* more than this at once and the oldest voice makes room */
export const MAX_VOICES = 12;

/* sounds that may wait for a context that is just waking up */
const QUEUED = 3;

/* seconds the volume takes to follow the slider, a jump would click */
const VOLUME_GLIDE = 0.03;

export interface ISoundDevice {
  /* a new context, or null where there is no Web Audio */
  createContext: () => AudioContext | null;
  isHidden: () => boolean;
  /* calls back when the page is hidden or shown, for as long as it lives */
  onVisibility: (listener: () => void) => void;
  random: () => number;
}

type WebkitWindow = Window & { webkitAudioContext?: typeof AudioContext };

const browser: ISoundDevice = {
  createContext() {
    if (typeof window === "undefined") return null;
    const Context =
      window.AudioContext ?? (window as WebkitWindow).webkitAudioContext;
    return Context ? new Context() : null;
  },
  isHidden: () => typeof document !== "undefined" && document.hidden,
  onVisibility(listener) {
    document.addEventListener("visibilitychange", listener);
  },
  random: Math.random,
};

export const createSoundEngine = (device: ISoundDevice = browser) => {
  const pool = createVoicePool<IVoice>(MAX_VOICES);
  let bus: IBus | null = null;
  let context: AudioContext | null = null;
  /* set when a context can't be had, so it is not tried on every tap */
  let broken = false;
  let waking = false;
  let enabled = true;
  let volume = defaultSoundPreferences.volume;

  const quiet = (promise: Promise<void> | undefined) =>
    promise?.catch(() => undefined);

  /* asked again on every gesture: a browser may have refused the last time */
  const wake = () => {
    if (!context || context.state === "running" || device.isHidden()) return;

    waking = true;
    const awake = () => {
      waking = false;
    };
    const resumed = context.resume();
    if (resumed) resumed.then(awake, awake);
    else awake();
  };

  const stopAll = () => {
    if (!context) return;
    const now = context.currentTime;
    pool.all().forEach((voice) => voice.stop(now));
  };

  /* a hidden page is silent and its audio thread sleeps */
  const follow = () => {
    if (!context) return;
    if (device.isHidden()) {
      /* or the rest of a fanfare would play when the page comes back */
      stopAll();
      quiet(context.suspend());
    } else if (enabled) {
      wake();
    }
  };

  const create = () => {
    try {
      context = device.createContext();
      if (!context) {
        broken = true;
        return;
      }
      bus = createBus(context, volumeToGain(volume), device.random);
      device.onVisibility(follow);
    } catch {
      broken = true;
      context = null;
      bus = null;
    }
  };

  const rest = () => {
    if (context && !enabled && pool.size === 0) quiet(context.suspend());
  };

  return {
    /*
     * Call from a tap, click or key press: only there may a browser start
     * audio (and iOS wants the context resumed in the very handler).
     */
    unlock() {
      if (!enabled || broken) return;
      if (!context) create();
      wake();
    },

    play(name: SoundName, options: ISoundOptions = {}) {
      if (!enabled || !context || !bus || device.isHidden()) return;
      /* hardly anything is queued on a sleeping context: it would all play at once */
      const asleep = context.state !== "running";
      if (asleep && (!waking || pool.size >= QUEUED)) return;

      try {
        const at = context.currentTime + Math.max(0, options.delay ?? 0);
        let voice: IVoice | null = null;
        let over = false;
        voice = startVoice(
          bus,
          SOUNDS[name],
          at,
          options,
          device.random,
          () => {
            over = true;
            if (voice) pool.remove(voice);
            rest();
          }
        );
        if (over) return;

        const now = context.currentTime;
        pool.add(voice).forEach((oldest) => oldest.stop(now));
      } catch {
        /* a sound that fails must never take the game with it */
      }
    },

    setEnabled(on: boolean) {
      if (enabled === on) return;
      enabled = on;
      if (!context) return;

      if (on) {
        wake();
      } else {
        stopAll();
        rest();
      }
    },

    setVolume(next: number) {
      volume = next;
      if (!context || !bus) return;
      bus.master.gain.setTargetAtTime(
        volumeToGain(next),
        context.currentTime,
        VOLUME_GLIDE
      );
    },

    /* voices that are sounding right now */
    get voices() {
      return pool.size;
    },

    get unlocked() {
      return context !== null;
    },
  };
};

/* the one the app plays on */
const engine = createSoundEngine();

export const unlock = engine.unlock;
export const play = engine.play;
export const setEnabled = engine.setEnabled;
export const setVolume = engine.setVolume;
