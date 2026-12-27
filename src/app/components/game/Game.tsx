import React, { useState } from "react";

import { getDifficulty } from "../../../game/config";
import { IPreferences } from "../../../game/preferences";
import { formatTime } from "../../../game/statistics";
import { useMemoryGame } from "../../../hooks/useMemoryGame";

import GameNavigation from "./GameNavigation";
import Grid from "./grid/Grid";
import PlayAgainButton from "./PlayAgainButton";
import GameFinished from "./game-win-modal/GameFinished";

import "./Game.scss";

interface IGame {
  game: ReturnType<typeof useMemoryGame>;
  settings: IPreferences;
  onChangeSettings: (settings: Partial<IPreferences>) => void;
  onResetStatistics: () => void;
  onNewGame: () => void;
}

const Game = ({
  game,
  settings,
  onChangeSettings,
  onResetStatistics,
  onNewGame,
}: IGame) => {
  const { gameId, cards, picked, turns, startedAt, finishedAt, flip } = game;
  const [closedSummary, setClosedSummary] = useState<number>(0);

  return (
    <main className="app-content">
      {finishedAt !== null && startedAt !== null && (
        <GameFinished
          turns={turns}
          time={formatTime(finishedAt - startedAt)}
          isOpen={closedSummary !== gameId}
          onClose={() => setClosedSummary(gameId)}
          onNewGame={onNewGame}
        />
      )}
      <GameNavigation
        settings={settings}
        onChangeSettings={onChangeSettings}
        onResetStatistics={onResetStatistics}
      />
      <Grid
        key={gameId}
        difficulty={getDifficulty(game.difficultyId)}
        cards={cards}
        picked={picked}
        effects={settings.effects}
        onFlip={flip}
      />
      <div className="game-information">
        <div className="turns-counter">
          <span className="turn-text" aria-hidden="true">
            Turns
          </span>
          <span className="turn-number" aria-label={`Turns: ${turns}`}>
            {turns}
          </span>
        </div>
        <PlayAgainButton onClick={onNewGame} />
      </div>
    </main>
  );
};

export default Game;
