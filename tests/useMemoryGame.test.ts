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
});
