import { ISpellsState, Refusal } from "../../../../game/casting";
import { GameEvent } from "../../../../game/events";
import { SpellTier, getSpell } from "../../../../game/spells";

/* what fits on a button */
export const shortName = (name: string) => name.split(" ")[0];

export const NUMERALS: Record<SpellTier, string> = {
  1: "I",
  2: "II",
  3: "III",
};

/* why a spell can not be cast right now, for the player to read */
export const REFUSALS: Record<Refusal, string> = {
  board: "No spells on this board",
  spell: "No such spell",
  over: "The game is over",
  turn: "Not your turn",
  busy: "Wait for the cards to turn back",
  mana: "Not enough mana",
  warded: "The ward is still up",
  target: "Pick a card that lies face down",
};

const count = (n: number, one: string, many: string) =>
  `${n} ${n === 1 ? one : many}`;

/* the row or column Echo has lit, by what is on screen; null for any other shape */
export const echoLine = (
  spells: ISpellsState | null,
  transposed: boolean
): string | null => {
  const echo = spells?.echo;
  if (!echo || (echo.shape !== "row" && echo.shape !== "column")) return null;
  const across = (echo.shape === "row") !== transposed;
  return `Echo: the twin is in ${across ? "row" : "column"} ${echo.line + 1}.`;
};

/*
 * What a spell or a ward has just done, in a sentence for the status line and
 * for a screen reader. A turned board swaps rows and columns: the sentence
 * goes by what is on screen.
 */
export const eventText = (
  event: GameEvent,
  spells: ISpellsState | null,
  transposed: boolean
): string | null => {
  if (event.type === "forgiven") {
    return event.left > 0
      ? `Ward took the miss. ${count(event.left, "more", "more")} to go.`
      : "Ward took the miss.";
  }
  if (event.type !== "cast") return null;

  const name = getSpell(event.spell)?.name ?? "Spell";
  const shown = event.positions.length;
  switch (event.spell) {
    case "glimpse":
    case "nova":
      return `${name} shows ${count(shown, "card", "cards")}.`;
    case "ward": {
      const misses = spells?.wards[event.player] ?? 1;
      return misses > 1
        ? `Ward is up: the next ${misses} misses are forgiven.`
        : "Ward is up: the next miss is forgiven.";
    }
    case "echo": {
      const line = echoLine(spells, transposed);
      if (line) return line;
      return shown === 1
        ? `Echo: the twin is card ${event.positions[0] + 1}.`
        : `Echo: the twin is one of ${count(shown, "lit card", "lit cards")}.`;
    }
    case "chain": {
      const found = `Chain Lightning found ${count(
        event.found.length,
        "pair",
        "pairs"
      )}`;
      return shown
        ? `${found} and shows ${count(shown, "card", "cards")}.`
        : `${found}.`;
    }
  }
};
