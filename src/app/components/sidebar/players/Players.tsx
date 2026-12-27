import React, { useState } from "react";

import { IRoomView } from "../../../../game/multiplayer/session";
import {
  IPlayerPreferences,
  IPlayerSetup,
  MAX_PLAYERS,
  PLAYER_NAME_LENGTH,
  cleanPlayerName,
  nextPlayerColor,
  withPlayerColor,
} from "../../../../game/players";

import "../../game/players/playerColors.scss";
import "./Players.scss";

export interface IPlayers extends IPlayerPreferences {
  /* a new number of players is a new game, a name or a colour is not */
  onChangeCount: (count: number) => void;
  onChangePlayers: (players: IPlayerSetup[]) => void;
  onPlayTogether: () => void;
  /* the room this tab is in */
  room: IRoomView | null;
  onLeaveRoom: () => void;
}

interface INameInput {
  seat: number;
  name: string;
  onChange: (name: string) => void;
}

/* the field may be empty while it is typed in, the name of a player never is */
const NameInput = ({ seat, name, onChange }: INameInput) => {
  const [draft, setDraft] = useState<string | null>(null);

  return (
    <input
      className="name-input"
      type="text"
      aria-label={`Name of player ${seat + 1}`}
      value={draft ?? name}
      maxLength={PLAYER_NAME_LENGTH}
      autoComplete="off"
      autoCapitalize="words"
      spellCheck={false}
      enterKeyHint="done"
      onChange={(event) => {
        setDraft(event.target.value);
        onChange(cleanPlayerName(event.target.value, seat));
      }}
      onBlur={() => setDraft(null)}
      onKeyDown={(event) => {
        if (event.key === "Enter") event.currentTarget.blur();
      }}
    />
  );
};

const Players = ({
  playerCount,
  players,
  onChangeCount,
  onChangePlayers,
  onPlayTogether,
  room,
  onLeaveRoom,
}: IPlayers) => {
  if (room) {
    return (
      <div className="players-box">
        <p className="room-code">
          Room <strong>{room.code}</strong>
        </p>
        <ul className="room-seats">
          {room.seats.map(({ id, name, color, connected }) => (
            <li
              key={id}
              className={connected ? "" : "away"}
              data-player-color={color}
            >
              <span className="swatch" aria-hidden="true" />
              <span className="seat-name">{name}</span>
              {id === room.me && <span className="seat-tag">you</span>}
              {id === room.hostId && <span className="seat-tag">host</span>}
            </li>
          ))}
        </ul>
        <button
          type="button"
          className="together-button unstyled-button"
          onClick={onPlayTogether}
        >
          Room
        </button>
        <button
          type="button"
          className="leave-button unstyled-button"
          onClick={onLeaveRoom}
        >
          {room.role === "host" ? "Close room" : "Leave room"}
        </button>
      </div>
    );
  }

  const change = (seat: number, player: Partial<IPlayerSetup>) =>
    onChangePlayers(
      player.color
        ? withPlayerColor(players, seat, player.color)
        : players.map((old, i) => (i === seat ? { ...old, ...player } : old))
    );

  return (
    <div className="players-box">
      <div className="player-count" role="group" aria-label="Number of players">
        {Array.from({ length: MAX_PLAYERS }, (_, i) => i + 1).map((count) => (
          <button
            type="button"
            key={count}
            className="count unstyled-button"
            aria-pressed={count === playerCount}
            aria-label={count === 1 ? "1 player" : `${count} players`}
            onClick={() => onChangeCount(count)}
          >
            {count}
          </button>
        ))}
      </div>
      <ul className="player-list">
        {players.slice(0, playerCount).map(({ name, color }, seat) => (
          <li className="player-row" key={seat} data-player-color={color}>
            <button
              type="button"
              className="color-button unstyled-button"
              aria-label={`Colour of ${name}: ${color}. Change colour`}
              onClick={() =>
                change(seat, {
                  color: nextPlayerColor({ playerCount, players }, seat),
                })
              }
            >
              <span className="swatch" aria-hidden="true" />
            </button>
            <NameInput
              seat={seat}
              name={name}
              onChange={(next) => change(seat, { name: next })}
            />
          </li>
        ))}
      </ul>
      <button
        type="button"
        className="together-button unstyled-button"
        onClick={onPlayTogether}
      >
        Play together
      </button>
    </div>
  );
};

export default Players;
