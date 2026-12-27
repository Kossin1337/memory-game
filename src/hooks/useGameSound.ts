import { useEffect } from "react";

import { IGameState } from "../game/gameReducer";
import { ISoundPreferences } from "../game/soundPreferences";
import {
  SoundEvent,
  createRateLimit,
  hapticFor,
  mayVibrate,
  soundsFor,
} from "../app/sound/cues";
import { play, setEnabled, setVolume, unlock } from "../app/sound/engine";
import { canVibrate, vibrate } from "../app/sound/haptics";

import { useGameEvents } from "./useGameEvents";
import { useReducedMotion } from "./useReducedMotion";

/* a browser starts audio from these only, see unlock */
const GESTURES = ["mousedown", "touchend", "click", "keydown"] as const;

/* buttons that have a sound of their own, or want none */
const SILENT = ".card, [data-sound='none']";
const DIALOG = ".modal-backdrop";
/* the board while its effects are wild, see Grid */
const WILD_BOARD = ".grid-wrapper.effects-wild";

/* milliseconds between two crackles at the cursor */
const CRACKLE_EVERY = 420;
/* a click that opens or closes a dialog is heard as the dialog, not as both */
const DIALOG_CLICK_MS = 120;

/* not in every browser, and not in the typings yet */
type Activation = Navigator & { userActivation?: { hasBeenActive: boolean } };

const element = (event: Event) =>
  event.target instanceof Element ? event.target : null;

/*
 * Everything the game is heard and felt by: the events of the game, buttons,
 * dialogs and the wild board. Sounds are never the only sign of anything, the
 * screen shows it all too.
 */
export const useGameSound = (game: IGameState, settings: ISoundPreferences) => {
  const reducedMotion = useReducedMotion();
  const { sound, volume, haptics } = settings;

  useEffect(() => setEnabled(sound), [sound]);
  useEffect(() => setVolume(volume), [volume]);

  useGameEvents(game, (event: SoundEvent) => {
    soundsFor(event).forEach((cue) => play(cue.sound, cue.options));

    const pattern = hapticFor(event);
    const allowed = mayVibrate({
      enabled: haptics,
      supported: canVibrate(),
      reducedMotion,
      hidden: document.hidden,
    });
    if (pattern && allowed) vibrate(pattern);
  });

  useEffect(() => {
    const crackles = createRateLimit(CRACKLE_EVERY);
    let dialogs = document.querySelectorAll(DIALOG).length;
    let dialogChanged = -Infinity;

    const handleGesture = () => {
      /* where the browser tells, wait for a gesture that really counts */
      const activation = (navigator as Activation).userActivation;
      if (!activation || activation.hasBeenActive) unlock();
    };

    /*
     * Heard once the click has been dealt with: only then is it known whether
     * it opened or closed a dialog, which has a sound of its own.
     */
    const handleClick = (event: MouseEvent) => {
      const button = element(event)?.closest("button");
      if (!button || button.closest(SILENT)) return;

      const before = dialogs;
      window.setTimeout(() => {
        const changed =
          document.querySelectorAll(DIALOG).length !== before ||
          performance.now() - dialogChanged < DIALOG_CLICK_MS;
        if (!changed) play("click");
      }, 0);
    };

    /* dialogs are added to the body and taken away again, see ModalTemplate */
    const observer = new MutationObserver(() => {
      const open = Array.from(document.querySelectorAll(DIALOG));
      if (open.length === dialogs) return;

      const opened = open.length > dialogs;
      dialogs = open.length;
      dialogChanged = performance.now();
      /* the summary of a game opens to its fanfare */
      const summary = open[open.length - 1]?.querySelector(".game-finished");
      if (!opened || !summary) play(opened ? "open" : "close");
    });
    observer.observe(document.body, { childList: true });

    /* a press on the wild board sends a ring over it */
    const handleDown = (event: PointerEvent) => {
      if (event.pointerType === "mouse") handleGesture();

      const target = element(event);
      if (!target?.closest(WILD_BOARD)) return;
      /* softer on a card: it is about to turn and makes its own sound */
      play("shockwave", { gain: target.closest(".card") ? 0.4 : 1 });
    };

    /* lightning follows the cursor over the cards */
    const handleMove = (event: PointerEvent) => {
      if (event.pointerType !== "mouse") return;
      if (!element(event)?.closest(".card")?.closest(WILD_BOARD)) return;
      if (crackles(event.timeStamp)) play("crackle");
    };

    const capture = { capture: true, passive: true };
    GESTURES.forEach((type) =>
      document.addEventListener(type, handleGesture, capture)
    );
    document.addEventListener("pointerdown", handleDown, capture);
    document.addEventListener("pointermove", handleMove, capture);
    /* before anything can stop the click: dialogs keep theirs to themselves */
    document.addEventListener("click", handleClick, capture);

    return () => {
      observer.disconnect();
      GESTURES.forEach((type) =>
        document.removeEventListener(type, handleGesture, capture)
      );
      document.removeEventListener("pointerdown", handleDown, capture);
      document.removeEventListener("pointermove", handleMove, capture);
      document.removeEventListener("click", handleClick, capture);
    };
  }, []);
};
