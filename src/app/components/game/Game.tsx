import React, { useEffect, useState } from "react";

import { getDifficulty } from "../../../game/config";
import { IPreferences } from "../../../game/preferences";
import { formatTime } from "../../../game/statistics";
import { useMemoryGame } from "../../../hooks/useMemoryGame";
import { IGameRoom } from "../../../hooks/useTable";
import { useReducedMotion } from "../../../hooks/useReducedMotion";

import GameNavigation from "./GameNavigation";
import Grid from "./grid/Grid";
import PlayAgainButton from "./PlayAgainButton";
import GameFinished from "./game-win-modal/GameFinished";
import PlayerRanking from "./game-win-modal/PlayerRanking";
import Scoreboard from "./players/Scoreboard";
import TurnBanner from "./players/TurnBanner";
import LiveStats from "../statistics/LiveStats";

import "./Game.scss";

const WIN_STORM_MS = 1700;

interface IGame {
  game: ReturnType<typeof useMemoryGame>;
  /* set while the game is played in a room */
  room?: IGameRoom | null;
  settings: IPreferences;
  onChangeSettings: (settings: Partial<IPreferences>) => void;
  onResetStatistics: () => void;
  onNewGame: () => void;
}

const Game = ({
  game,
  room,
  settings,
  onChangeSettings,
  onResetStatistics,
  onNewGame,
}: IGame) => {
  const { gameId, cards, picked, turns, startedAt, finishedAt, flip } = game;
  const [closedSummary, setClosedSummary] = useState<number>(0);
  /* more than one player: there are scores, turns and a colour per player */
  const shared = game.players.length > 1;
  const seat = room?.seat;

  /* the storm over a finished board is watched before the summary opens */
  const reducedMotion = useReducedMotion();
  const storm = settings.effects === "wild" && !reducedMotion;
  const [watched, setWatched] = useState<number>(0);
  const finished = finishedAt !== null;
  useEffect(() => {
    if (!finished || !storm) return;
    const timeout = setTimeout(() => setWatched(gameId), WIN_STORM_MS);
    return () => clearTimeout(timeout);
  }, [finished, storm, gameId]);

  return (
    <main className={shared ? "app-content shared" : "app-content"}>
      {finishedAt !== null && startedAt !== null && (
        <GameFinished
          turns={turns}
          time={formatTime(finishedAt - startedAt)}
          isOpen={closedSummary !== gameId && (!storm || watched === gameId)}
          onClose={() => setClosedSummary(gameId)}
          onNewGame={onNewGame}
          ranking={
            shared ? <PlayerRanking game={game} seat={seat} /> : undefined
          }
        />
      )}
      <GameNavigation
        settings={settings}
        onChangeSettings={onChangeSettings}
        onResetStatistics={onResetStatistics}
      />
      {shared && <Scoreboard game={game} seat={seat} note={room?.note} />}
      <Grid
        key={gameId}
        difficulty={getDifficulty(game.difficultyId)}
        cards={cards}
        picked={picked}
        streak={game.streak}
        effects={settings.effects}
        onFlip={flip}
        tint={shared ? game.players[game.current].color : undefined}
        owners={
          shared
            ? cards.map(({ id }) => game.players[game.owners[id]]?.color)
            : undefined
        }
      >
        {shared && <TurnBanner game={game} seat={seat} />}
      </Grid>
      <div className="game-information">
        <LiveStats game={game} solo={!shared} />
        <div className="turns-counter">
          <span className="turn-text" aria-hidden="true">
            Turns
          </span>
          <span className="turn-number" aria-label={`Turns: ${turns}`}>
            {turns}
          </span>
        </div>
        {!room || room.canDeal ? (
          <PlayAgainButton onClick={onNewGame} />
        ) : (
          <p className="room-wait">Room {room.code}</p>
        )}
      </div>
    </main>
  );
};

export default Game;
