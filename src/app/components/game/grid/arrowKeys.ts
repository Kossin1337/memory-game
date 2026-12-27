import { KeyboardEvent } from "react";

/*
 * Arrow keys, Home and End move between cards as they appear on screen. Cards
 * are dealt in lines of `lineLength`, which run down when the board is turned.
 */
export const moveFocus = (
  event: KeyboardEvent<HTMLElement>,
  lineLength: number,
  transposed: boolean
) => {
  if (event.altKey || event.ctrlKey || event.metaKey) return;

  const cards = Array.from(
    event.currentTarget.querySelectorAll<HTMLButtonElement>(".card")
  );
  const index = cards.indexOf(event.target as HTMLButtonElement);
  if (index < 0) return;

  const position = index % lineLength;
  const lineStart = index - position;
  const along = (step: number) =>
    position + step >= 0 && position + step < lineLength ? index + step : index;
  const across = (step: number) =>
    cards[index + step * lineLength] ? index + step * lineLength : index;

  const [back, forward, up, down] = transposed
    ? ["ArrowUp", "ArrowDown", "ArrowLeft", "ArrowRight"]
    : ["ArrowLeft", "ArrowRight", "ArrowUp", "ArrowDown"];

  let next: number;
  if (event.key === back) next = along(-1);
  else if (event.key === forward) next = along(1);
  else if (event.key === up) next = across(-1);
  else if (event.key === down) next = across(1);
  /* Home and End stay in the row on screen */
  else if (event.key === "Home") next = transposed ? position : lineStart;
  else if (event.key === "End")
    next = transposed
      ? cards.length - lineLength + position
      : lineStart + lineLength - 1;
  else return;

  event.preventDefault();
  cards[next]?.focus();
};
