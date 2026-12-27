// @vitest-environment jsdom
import { act, renderHook } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { MISMATCH_DELAY_MS } from "../src/game/config";
import { useMemoryGame } from "../src/hooks/useMemoryGame";

describe("useMemoryGame", () => {
  beforeEach(() => {
    vi.useFakeTimers();
  });
  afterEach(() => {
    vi.useRealTimers();
    vi.restoreAllMocks();
  });

  const setup = () => {
    const { result } = renderHook(() => useMemoryGame());
    act(() => result.current.start("easy", "ghosts"));

    const [first] = result.current.cards;
    const other = result.current.cards.find((c) => c.src !== first.src)!;
    act(() => result.current.flip(first.id));
    act(() => result.current.flip(other.id));
    return result;
  };

  it("turns a mismatch back after the delay", () => {
    const result = setup();
    expect(result.current.picked).toHaveLength(2);
    act(() => vi.advanceTimersByTime(MISMATCH_DELAY_MS));
    expect(result.current.picked).toEqual([]);
    expect(result.current.turns).toBe(1);
  });

  it("starts a clean game while a mismatch is still showing", () => {
    const result = setup();
    act(() => result.current.start("casual", "ghosts"));
    act(() => vi.advanceTimersByTime(MISMATCH_DELAY_MS * 2));

    expect(result.current.cards).toHaveLength(20);
    expect(result.current.turns).toBe(0);
    expect(vi.getTimerCount()).toBe(0);
  });

  const setVisibility = (state: DocumentVisibilityState) => {
    vi.spyOn(document, "visibilityState", "get").mockReturnValue(state);
    act(() => {
      document.dispatchEvent(new Event("visibilitychange"));
    });
  };

  const solve = (result: ReturnType<typeof setup>) => {
    const sources = new Set(result.current.cards.map((c) => c.src));
    sources.forEach((src) =>
      result.current.cards
        .filter((c) => c.src === src)
        .forEach(({ id }) => act(() => result.current.flip(id)))
    );
  };

  const played = (result: ReturnType<typeof setup>) =>
    result.current.finishedAt! - result.current.startedAt!;

  it("does not count the time the page is hidden", () => {
    const result = setup();
    act(() => vi.advanceTimersByTime(5000));
    setVisibility("hidden");
    act(() => vi.advanceTimersByTime(60000));
    /* hidden twice in a row must not restart the pause */
    setVisibility("hidden");
    act(() => vi.advanceTimersByTime(60000));
    setVisibility("visible");
    act(() => vi.advanceTimersByTime(2000));
    solve(result);

    expect(played(result)).toBe(7000);
  });

  it("resumes on a pick even without a visible event", () => {
    const result = setup();
    act(() => vi.advanceTimersByTime(1000));
    setVisibility("hidden");
    act(() => vi.advanceTimersByTime(9000));
    solve(result);

    expect(result.current.pausedAt).toBeNull();
    expect(played(result)).toBe(1000);
  });

  it("has nothing to pause before the first card or after the last", () => {
    const { result } = renderHook(() => useMemoryGame());
    act(() => result.current.start("easy", "ghosts"));
    setVisibility("hidden");
    expect(result.current.pausedAt).toBeNull();
    setVisibility("visible");

    act(() => vi.advanceTimersByTime(3000));
    solve(result);
    setVisibility("hidden");
    expect(result.current.pausedAt).toBeNull();
    expect(played(result)).toBe(0);
  });
});
