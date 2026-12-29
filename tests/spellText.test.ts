import { describe, expect, it } from "vitest";

import { echoLine } from "../src/app/components/game/spells/spellText";
import { ISpellsState } from "../src/game/casting";

const lit = (shape: string, line: number) =>
  ({ echo: { shape, line } }) as unknown as ISpellsState;

describe("what Echo says", () => {
  it("names the row or column as the board lies", () => {
    expect(echoLine(lit("row", 1), false)).toBe("Echo: the twin is in row 2.");
    expect(echoLine(lit("column", 4), false)).toBe(
      "Echo: the twin is in column 5."
    );
  });

  it("swaps them on a board that was turned on its side", () => {
    expect(echoLine(lit("row", 1), true)).toBe(
      "Echo: the twin is in column 2."
    );
    expect(echoLine(lit("column", 4), true)).toBe(
      "Echo: the twin is in row 5."
    );
  });

  it("says nothing for a block of cards or when no Echo is lit", () => {
    expect(echoLine(lit("block", 0), false)).toBeNull();
    expect(
      echoLine({ echo: null } as unknown as ISpellsState, false)
    ).toBeNull();
    expect(echoLine(null, true)).toBeNull();
  });
});
