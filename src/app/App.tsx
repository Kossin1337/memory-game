"use client";

import React, { useEffect, useRef, useState } from "react";
import { MotionConfig } from "framer-motion";

import Sidebar from "./components/sidebar/Sidebar";
import Game from "./components/game/Game";

import {
  DeckId,
  DifficultyId,
  ThemeId,
  deckSupports,
  getDeck,
  getDifficulty,
} from "../game/config";
import {
  IPreferences,
  defaultPreferences,
  parsePreferences,
} from "../game/preferences";
import { readStorage, writeStorage } from "../game/storage";
import { useMemoryGame } from "../hooks/useMemoryGame";
import { useStatistics } from "../hooks/useStatistics";

import "./App.scss";

const PREFERENCES_KEY = "memory-game:preferences";

export const App = () => {
  const [preferences, setPreferences] =
    useState<IPreferences>(defaultPreferences);
  const { statistics, record, reset } = useStatistics();
  const game = useMemoryGame();
  const recordedGame = useRef(0);

  const { gameId, difficultyId, deckId, turns, startedAt, finishedAt, start } =
    game;

  /* deal on the client only, a shuffle would not match between server and browser */
  useEffect(() => {
    const stored = parsePreferences(readStorage(PREFERENCES_KEY));
    setPreferences(stored);
    start(stored.difficultyId, stored.deckId);
  }, [start]);

  /* not on the first render, that would undo the theme set by layout.tsx */
  useEffect(() => {
    if (gameId === 0) return;
    document.documentElement.dataset.theme = preferences.theme;
  }, [gameId, preferences.theme]);

  useEffect(() => {
    if (finishedAt === null || startedAt === null) return;
    if (recordedGame.current === gameId) return;

    recordedGame.current = gameId;
    record({ difficultyId, turns, timeMs: finishedAt - startedAt });
  }, [gameId, difficultyId, turns, startedAt, finishedAt, record]);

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

  const selectTheme = (theme: ThemeId) =>
    savePreferences({ ...preferences, theme });

  return (
    <MotionConfig reducedMotion="user">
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
          theme={preferences.theme}
          onSelectTheme={selectTheme}
          onResetStatistics={reset}
          onNewGame={() => start(preferences.difficultyId, preferences.deckId)}
        />
      </div>
    </MotionConfig>
  );
};
