/*
 * A phone that buzzes in the hand. Only Android browsers can: iOS has no
 * vibrate, and on a desktop it would do nothing, so both count as unable.
 */
export const canVibrate = () =>
  typeof navigator !== "undefined" &&
  typeof navigator.vibrate === "function" &&
  (navigator.maxTouchPoints > 0 ||
    (typeof matchMedia === "function" &&
      matchMedia("(pointer: coarse)").matches));

/* milliseconds on, off, on, ... */
export const vibrate = (pattern: number[]) => {
  try {
    navigator.vibrate(pattern);
  } catch {
    /* a browser may refuse, the game goes on without */
  }
};
