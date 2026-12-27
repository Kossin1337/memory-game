// @vitest-environment jsdom
import { act, renderHook } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { WalletProvider } from "../src/app/components/wallet/WalletContext";
import { GLIMPSE_MS, MANA, NOVA_MS } from "../src/game/spells";
import { WALLET_KEY, emptyWallet } from "../src/game/wallet";
import { useMemoryGame } from "../src/hooks/useMemoryGame";
import { EVOLVED_MS, useSpellGrowth } from "../src/hooks/useSpellGrowth";

/* a card in the middle of the 7 x 8 board */
const MIDDLE = 27;

describe("spells in a game on this device", () => {
  beforeEach(() => {
    vi.useFakeTimers();
    localStorage.clear();
  });
  afterEach(() => {
    vi.useRealTimers();
    vi.restoreAllMocks();
  });

  const own = (wallet: Record<string, unknown>) =>
    localStorage.setItem(
      WALLET_KEY,
      JSON.stringify({ ...emptyWallet(), ...wallet })
    );

  const setup = (difficultyId: "mega" | "ultra" = "mega") => {
    const { result } = renderHook(
      () => {
        const game = useMemoryGame();
        return { game, evolved: useSpellGrowth(game) };
      },
      { wrapper: WalletProvider }
    );
    act(() => result.current.game.start(difficultyId, "ghosts"));
    return result;
  };
  const stored = () => JSON.parse(localStorage.getItem(WALLET_KEY) ?? "{}");

  const setVisibility = (state: DocumentVisibilityState) => {
    vi.spyOn(document, "visibilityState", "get").mockReturnValue(state);
    act(() => {
      document.dispatchEvent(new Event("visibilitychange"));
    });
  };

  it("has no spells on a classic board", () => {
    const result = setup("ultra");
    expect(result.current.game.spells).toBeNull();
    act(() => result.current.game.cast("ward"));
    expect(result.current.game.spells).toBeNull();
    expect(result.current.game.startedAt).toBeNull();
  });

  it("casts a spell at its tier 1 and turns the cards back in time", () => {
    const result = setup();
    const game = () => result.current.game;
    expect(game().spells?.mana).toEqual([MANA.start]);

    act(() => game().cast("glimpse", game().cards[MIDDLE].id));
    expect(game().spells?.reveal?.ids).toHaveLength(5);
    expect(game().spells?.mana).toEqual([0]);
    expect(game().spells?.last).toMatchObject({ spell: "glimpse", tier: 1 });

    act(() => vi.advanceTimersByTime(GLIMPSE_MS[0] - 1));
    expect(game().spells?.reveal).not.toBeNull();
    act(() => vi.advanceTimersByTime(1));
    expect(game().spells?.reveal).toBeNull();
    expect(stored().casts).toEqual({ glimpse: 1 });
  });

  it("refuses a spell the player does not own", () => {
    const result = setup();
    const game = () => result.current.game;
    act(() => game().cast("echo", game().cards[MIDDLE].id));
    expect(game().spells?.echo).toBeNull();
    expect(game().spells?.mana).toEqual([MANA.start]);
    expect(game().spells?.count).toBe(0);
  });

  it("casts a spell that was bought, at the tier it has grown to", () => {
    own({ owned: ["spell:echo"], casts: { echo: 15, glimpse: 5 } });
    const result = setup();
    const game = () => result.current.game;

    act(() => game().cast("echo", game().cards[MIDDLE].id));
    expect(game().spells?.last).toMatchObject({ spell: "echo", tier: 3 });
    expect(game().spells?.echo?.ids).toHaveLength(1);
    expect(stored().casts.echo).toBe(16);
    expect(result.current.evolved).toBeNull();
  });

  it("says once that a spell has evolved, with the cast that did it", () => {
    own({ casts: { glimpse: 4 } });
    const result = setup();
    const game = () => result.current.game;

    act(() => game().cast("glimpse", game().cards[MIDDLE].id));
    /* this cast was still the old tier, the next one is the new */
    expect(game().spells?.last?.tier).toBe(1);
    expect(result.current.evolved).toMatchObject({ spell: "glimpse", tier: 2 });
    expect(stored().casts.glimpse).toBe(5);

    act(() => vi.advanceTimersByTime(EVOLVED_MS));
    expect(result.current.evolved).toBeNull();
  });

  it("forgets what a spell shows when a new game is dealt", () => {
    const result = setup();
    const game = () => result.current.game;
    act(() => game().cast("glimpse", game().cards[MIDDLE].id));
    act(() => game().start("giga", "ghosts"));

    expect(game().spells?.reveal).toBeNull();
    expect(game().spells?.mana).toEqual([MANA.start]);
    act(() => vi.advanceTimersByTime(GLIMPSE_MS[2] * 2));
    expect(game().cards).toHaveLength(72);
    expect(game().spells?.reveal).toBeNull();
    expect(vi.getTimerCount()).toBe(0);
  });

  it("keeps the cards of a spell shown while the page is hidden", () => {
    own({ owned: ["spell:nova"] });
    const result = setup();
    const game = () => result.current.game;
    /* enough mana for a Supernova: the pairs of the board, one by one */
    const sources = Array.from(new Set(game().cards.map(({ src }) => src)));
    for (const src of sources) {
      if ((game().spells?.mana[0] ?? 0) >= 80) break;
      game()
        .cards.filter((card) => card.src === src)
        .forEach(({ id }) => act(() => game().flip(id)));
    }
    act(() => game().cast("nova"));
    const shown = game().spells?.reveal?.ids.length ?? 0;
    expect(shown).toBeGreaterThan(30);

    act(() => vi.advanceTimersByTime(NOVA_MS[0] - 400));
    setVisibility("hidden");
    act(() => vi.advanceTimersByTime(60_000));
    expect(game().spells?.reveal?.ids).toHaveLength(shown);

    /* back: what was left of the flash, not a new one and not nothing */
    setVisibility("visible");
    act(() => vi.advanceTimersByTime(399));
    expect(game().spells?.reveal).not.toBeNull();
    act(() => vi.advanceTimersByTime(1));
    expect(game().spells?.reveal).toBeNull();
  });
});
