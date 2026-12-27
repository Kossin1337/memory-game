"use client";

import React, { useEffect, useRef, useState } from "react";
import { MotionConfig } from "framer-motion";

import Sidebar from "./components/sidebar/Sidebar";
import Game from "./components/game/Game";
import { StatisticsProvider } from "./components/statistics/StatisticsContext";

import {
  DeckId,
  DifficultyId,
  deckSupports,
  getDeck,
  getDifficulty,
} from "../game/config";
import {
  IPreferences,
  PREFERENCES_KEY,
  defaultPreferences,
  parsePreferences,
  resolveMode,
} from "../game/preferences";
import { readStorage, writeStorage } from "../game/storage";
import { useMemoryGame } from "../hooks/useMemoryGame";
import { useStatistics } from "../hooks/useStatistics";

import "./App.scss";

export const App = () => {
  const [preferences, setPreferences] =
    useState<IPreferences>(defaultPreferences);
  const game = useMemoryGame();
  const { statistics, record, reset, last } = useStatistics(game);
  const recordedGame = useRef(0);

  const { gameId, difficultyId, deckId, turns, startedAt, finishedAt, start } =
    game;

  /* deal on the client only, a shuffle would not match between server and browser */
  useEffect(() => {
    const stored = parsePreferences(readStorage(PREFERENCES_KEY));
    setPreferences(stored);
    start(stored.difficultyId, stored.deckId);
  }, [start]);

  /* not on the first render, that would undo what layout.tsx has set */
  const loaded = gameId !== 0;
  useEffect(() => {
    if (!loaded) return;

    const root = document.documentElement;
    const device = window.matchMedia("(prefers-color-scheme: light)");
    const apply = () => {
      root.dataset.theme = preferences.theme;
      root.dataset.mode = resolveMode(preferences.mode, device.matches);

      /* the browser's own bars follow the page */
      document
        .querySelector('meta[name="theme-color"]')
        ?.setAttribute(
          "content",
          getComputedStyle(root).getPropertyValue("--main-bg").trim()
        );
    };
    apply();

    device.addEventListener("change", apply);
    return () => device.removeEventListener("change", apply);
  }, [loaded, preferences.theme, preferences.mode]);

  useEffect(() => {
    if (finishedAt === null || startedAt === null) return;
    if (recordedGame.current === gameId) return;

    recordedGame.current = gameId;
    record({
      difficultyId,
      deckId,
      pairs: game.cards.length / 2,
      turns,
      misses: game.misses,
      bestStreak: game.bestStreak,
      timeMs: finishedAt - startedAt,
      finishedAt,
      players: 1,
      seed: game.seed,
    });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [gameId, finishedAt, record]);

  const savePreferences = (next: IPreferences) => {
    setPreferences(next);
    writeStorage(PREFERENCES_KEY, next);
  };

  const play = (next: IPreferences) => {
    savePreferences(next);
    start(next.difficultyId, next.deckId);
  };

  /* a small deck can't fill a big board, so one choice may adjust the other */
  const selectDifficulty = (id: DifficultyId) => {
    const fits = deckSupports(getDeck(preferences.deckId), getDifficulty(id));
    play({
      ...preferences,
      difficultyId: id,
      deckId: fits ? preferences.deckId : "ghosts",
    });
  };

  const selectDeck = (id: DeckId) => {
    const fits = deckSupports(
      getDeck(id),
      getDifficulty(preferences.difficultyId)
    );
    play({
      ...preferences,
      deckId: id,
      difficultyId: fits ? preferences.difficultyId : "easy",
    });
  };

  const changeSettings = (settings: Partial<IPreferences>) =>
    savePreferences({ ...preferences, ...settings });

  return (
    <MotionConfig reducedMotion="user">
      <StatisticsProvider statistics={statistics} last={last} game={game}>
      <div className="application-wrapper">
        <Sidebar
          difficultyId={preferences.difficultyId}
          deckId={preferences.deckId}
          statistics={statistics}
          onSelectDifficulty={selectDifficulty}
          onSelectDeck={selectDeck}
        />
        <Game
          game={game}
          settings={preferences}
          onChangeSettings={changeSettings}
          onResetStatistics={reset}
          onNewGame={() => start(preferences.difficultyId, preferences.deckId)}
        />
      </div>
      </StatisticsProvider>
    </MotionConfig>
  );
};
