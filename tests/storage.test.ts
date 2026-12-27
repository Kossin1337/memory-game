// @vitest-environment jsdom
import { act, renderHook } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { readStorage, writeStorage } from "../src/game/storage";
import { useStatistics } from "../src/hooks/useStatistics";

import { gameResult } from "./helpers";

const KEY = "memory-game:statistics";
const result = gameResult({ turns: 8, timeMs: 30000 });

beforeEach(() => window.localStorage.clear());
afterEach(() => {
  vi.restoreAllMocks();
});

describe("storage", () => {
  it("keeps values in memory when they cannot be saved", () => {
    const write = vi
      .spyOn(Storage.prototype, "setItem")
      .mockImplementation(() => {
        throw new Error("quota");
      });
    const { result: hook } = renderHook(() => useStatistics());
    act(() => hook.current.record(result));
    act(() => hook.current.record(result));
    expect(hook.current.statistics.easy.games).toBe(2);

    write.mockRestore();
    act(() => hook.current.record(result));
    expect(JSON.parse(window.localStorage.getItem(KEY)!).easy.games).toBe(3);
  });

  it("survives broken JSON", () => {
    window.localStorage.setItem("x", "{");
    expect(readStorage("x")).toBeNull();
    writeStorage("x", 1);
    expect(readStorage("x")).toBe(1);
  });
});

describe("useStatistics across tabs", () => {
  it("picks up what another tab saved", () => {
    const first = renderHook(() => useStatistics());
    const second = renderHook(() => useStatistics());
    act(() => second.result.current.record(result));

    /* the browser sends this to every tab but the one that wrote */
    act(() => {
      window.dispatchEvent(new StorageEvent("storage", { key: KEY }));
    });
    expect(first.result.current.statistics.easy.games).toBe(1);

    window.localStorage.clear();
    act(() => {
      window.dispatchEvent(new StorageEvent("storage", { key: null }));
    });
    expect(first.result.current.statistics.easy.games).toBe(0);
  });
});
