"use client";

import React, { useEffect, useRef, useState } from "react";
import { MotionConfig } from "framer-motion";

import Sidebar from "./components/sidebar/Sidebar";
import Game from "./components/game/Game";
import PlayTogether from "./components/multiplayer/PlayTogether";
import Shop from "./components/shop/Shop";
import { StatisticsProvider } from "./components/statistics/StatisticsContext";
import { useWalletContext } from "./components/wallet/WalletContext";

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
import { nextDeck, ownedChoice, ownsBoard, ownsDeck } from "../game/ownership";
import { playersFor } from "../game/players";
import { readStorage, writeStorage } from "../game/storage";
import { useGameSound } from "../hooks/useGameSound";
import { useMemoryGame } from "../hooks/useMemoryGame";
import { useTable } from "../hooks/useTable";
import { useStatistics } from "../hooks/useStatistics";

import "./App.scss";

export const App = () => {
  const [preferences, setPreferences] =
    useState<IPreferences>(defaultPreferences);
  const local = useMemoryGame();
  /* the game on the board: this device's own, or the one of a room */
  const table = useTable(local, preferences, (next) => savePreferences(next));
  const { game } = table;
  const { statistics, record, reset, last } = useStatistics(game);
  useGameSound(game, preferences);
  const recordedGame = useRef(0);
  /* the game last seen unfinished */
  const playedGame = useRef(0);
  const { ready: walletRead, owns } = useWalletContext();
  /* counts up to close the drawer when the shop deals a game */
  const [shopPlays, setShopPlays] = useState(0);

  const { gameId, difficultyId, deckId, turns, startedAt, finishedAt, start } =
    game;

  /* deal on the client only, a shuffle would not match between server and browser */
  useEffect(() => {
    const stored = parsePreferences(readStorage(PREFERENCES_KEY));
    setPreferences(stored);
    start(stored.difficultyId, stored.deckId, undefined, playersFor(stored));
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

  /*
   * Only a game that was seen being played here is recorded when it ends. A
   * game that is over at first sight is somebody else's (a room joined after
   * its last pair) or an old one of this device (shown for a moment when a
   * room is left): counting those would pay the same game again and again.
   */
  useEffect(() => {
    if (finishedAt === null) playedGame.current = gameId;
  }, [gameId, finishedAt]);

  useEffect(() => {
    if (finishedAt === null || startedAt === null) return;
    if (recordedGame.current === gameId) return;
    if (playedGame.current !== gameId) return;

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
      players: game.players.length,
      seed: game.seed,
      casts: game.spells?.casts,
    });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [gameId, finishedAt, record]);

  const savePreferences = (next: IPreferences) => {
    setPreferences(next);
    writeStorage(PREFERENCES_KEY, next);
  };

  const play = (next: IPreferences) => table.choose(next);

  /* a saved board or deck that is not owned gives way to one that is */
  useEffect(() => {
    if (!loaded || !walletRead) return;
    const owned = ownedChoice(preferences, owns);
    if (owned !== preferences) play(owned);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [loaded, walletRead, owns, preferences.difficultyId, preferences.deckId]);

  /* a small deck can't fill a big board, so one choice may adjust the other */
  const selectDifficulty = (id: DifficultyId) => {
    if (!ownsBoard(owns, id)) return;
    const fits = deckSupports(getDeck(preferences.deckId), getDifficulty(id));
    play({
      ...preferences,
      difficultyId: id,
      deckId: fits ? preferences.deckId : "ghosts",
    });
  };

  const selectDeck = (id: DeckId) => {
    if (!ownsDeck(owns, id)) return;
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

  /* in a room the host's deck is everybody's: it stays as it was chosen */
  const newGame = () => {
    if (preferences.shuffleDecks && table.room === null) {
      play({ ...preferences, deckId: nextDeck(preferences.deckId, owns) });
    } else {
      table.deal(preferences);
    }
  };

  const changeSettings = (settings: Partial<IPreferences>) =>
    savePreferences({ ...preferences, ...settings });

  return (
    <MotionConfig reducedMotion="user">
      <StatisticsProvider
        statistics={statistics}
        last={last}
        game={game}
        locked={table.room !== null}
      >
        <div className="application-wrapper">
          <Sidebar
            difficultyId={preferences.difficultyId}
            deckId={preferences.deckId}
            statistics={statistics}
            onSelectDifficulty={selectDifficulty}
            onSelectDeck={selectDeck}
            shuffleDecks={preferences.shuffleDecks}
            onShuffleDecks={(shuffleDecks) => changeSettings({ shuffleDecks })}
            players={table.players}
            closeSignal={table.started + shopPlays}
          />
          <Game
            game={game}
            room={table.room}
            settings={preferences}
            onChangeSettings={changeSettings}
            onResetStatistics={reset}
            onNewGame={newGame}
          />
          <PlayTogether {...table.dialog} />
          <Shop
            difficultyId={preferences.difficultyId}
            deckId={preferences.deckId}
            onPlayBoard={(id) => {
              selectDifficulty(id);
              setShopPlays((count) => count + 1);
            }}
            onPlayDeck={(id) => {
              selectDeck(id);
              setShopPlays((count) => count + 1);
            }}
          />
        </div>
      </StatisticsProvider>
    </MotionConfig>
  );
};
