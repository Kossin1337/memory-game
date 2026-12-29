import React, { useEffect, useState } from "react";

import { canTarget } from "../../../game/casting";
import { getDifficulty } from "../../../game/config";
import { IPreferences } from "../../../game/preferences";
import { SpellId } from "../../../game/spells";
import { formatTime } from "../../../game/statistics";
import { useMemoryGame } from "../../../hooks/useMemoryGame";
import { IGameRoom } from "../../../hooks/useTable";
import { useReducedMotion } from "../../../hooks/useReducedMotion";
import { useSpellGrowth } from "../../../hooks/useSpellGrowth";

import GameNavigation from "./GameNavigation";
import Grid from "./grid/Grid";
import PlayAgainButton from "./PlayAgainButton";
import GameFinished from "./game-win-modal/GameFinished";
import PlayerRanking from "./game-win-modal/PlayerRanking";
import Scoreboard from "./players/Scoreboard";
import TurnBanner from "./players/TurnBanner";
import LiveStats from "../statistics/LiveStats";
import SpellBar from "./spells/SpellBar";
import SpellEvolved from "./spells/SpellEvolved";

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

  /* on a board with spells: the one that waits for its card, and the bar */
  const magic = game.spells;
  const [armed, setArmed] = useState<SpellId | null>(null);
  const [transposed, setTransposed] = useState<boolean>(false);
  const evolved = useSpellGrowth(game, seat);
  /* a spell that waited for its card does not wait on the next board */
  useEffect(() => setArmed(null), [gameId]);
  const aim = (id: string) => {
    if (!armed || !canTarget(game, id)) return;
    game.cast(armed, id);
    setArmed(null);
  };

  return (
    <main
      className={`app-content${shared ? " shared" : ""}${
        magic ? " spellbound" : ""
      }`}
    >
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
      {magic && (
        <SpellBar
          game={game}
          seat={seat}
          armed={armed}
          onArm={setArmed}
          transposed={transposed}
          evolved={evolved}
        />
      )}
      <Grid
        key={gameId}
        difficulty={getDifficulty(game.difficultyId)}
        cards={cards}
        picked={picked}
        streak={game.streak}
        effects={settings.effects}
        onFlip={armed ? aim : flip}
        magic={magic}
        aiming={armed !== null}
        warded={!!magic && magic.wards[seat ?? game.current] > 0}
        onTransposed={setTransposed}
        tint={shared ? game.players[game.current].color : undefined}
        owners={
          shared
            ? cards.map(({ id }) => game.players[game.owners[id]]?.color)
            : undefined
        }
      >
        {shared && <TurnBanner game={game} seat={seat} />}
        {evolved && <SpellEvolved evolved={evolved} />}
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
