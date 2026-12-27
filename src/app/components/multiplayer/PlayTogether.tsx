import React, { useEffect, useState } from "react";

import { cleanRoomCode, isRoomCode } from "../../../game/multiplayer/protocol";
import { IRoomView, RoomEnd } from "../../../game/multiplayer/session";
import { canBroadcast } from "../../../game/multiplayer/transport";
import { MAX_PLAYERS, PLAYER_NAME_LENGTH } from "../../../game/players";
import ModalTemplate from "../modal/ModalTemplate";

import "../game/players/playerColors.scss";
import "./PlayTogether.scss";

interface IPlayTogether {
  isOpen: boolean;
  onClose: () => void;
  /* what this player is called on this device */
  name: string;
  /* the room this tab is in or has just been in */
  room: IRoomView | null;
  onPassAndPlay: (players: number) => void;
  onCreate: (name: string) => void;
  onJoin: (code: string, name: string) => void;
  onStart: () => void;
  onLeave: () => void;
}

const NO_ROOM = "No room with this code is open in this browser.";

const ENDED: Record<RoomEnd, string> = {
  "not-found": NO_ROOM,
  full: "This room is full.",
  started: "This room is already playing.",
  "host-left": "The host closed the room.",
  removed: "You are no longer in this room.",
  left: "",
};

/* said in every state of the dialog: what a room can and can not do */
const Limits = () => (
  <p className="limits">
    Rooms connect tabs and windows of this browser. Playing across devices needs
    a server, which this build does not have.
  </p>
);

interface IRoomProps {
  room: IRoomView;
  onStart: () => void;
  onLeave: () => void;
}

const Room = ({ room, onStart, onLeave }: IRoomProps) => {
  const [copied, setCopied] = useState<boolean>(false);
  useEffect(() => {
    if (!copied) return;
    const timeout = setTimeout(() => setCopied(false), 2000);
    return () => clearTimeout(timeout);
  }, [copied]);

  const copy = async () => {
    try {
      await navigator.clipboard.writeText(room.code);
      setCopied(true);
    } catch {
      /* no clipboard here: the code is on the screen and can be selected */
    }
  };

  const host = room.role === "host";
  const here = room.seats.filter(({ connected }) => connected).length;
  const hostName = room.seats.find(({ id }) => id === room.hostId)?.name;
  const lobby = room.status === "lobby";

  return (
    <>
      <h2 className="together-header">Room</h2>
      <div className="room-code">
        <span className="code" aria-label={`Room code ${room.code}`}>
          {room.code}
        </span>
        <button
          type="button"
          className="copy-code unstyled-button"
          onClick={copy}
        >
          {copied ? "Copied" : "Copy"}
        </button>
      </div>
      <p className="hint" role="status">
        {!lobby
          ? "The game is on."
          : host
            ? "Open the game in another tab and join with this code."
            : `Waiting for ${hostName} to start.`}
      </p>
      <ul
        className="room-seats"
        aria-label={`Players, ${room.seats.length} of ${MAX_PLAYERS}`}
      >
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
            {!connected && <span className="seat-tag">left</span>}
          </li>
        ))}
      </ul>
      {host && lobby && (
        <button
          type="button"
          className="primary start-room unstyled-button"
          disabled={here < 2}
          onClick={onStart}
        >
          {here < 2 ? "Waiting for players" : "Start game"}
        </button>
      )}
      <button
        type="button"
        className="secondary leave-room unstyled-button"
        onClick={onLeave}
      >
        {host ? "Close room" : "Leave room"}
      </button>
      <Limits />
    </>
  );
};

const PlayTogether = ({
  isOpen,
  onClose,
  name,
  room,
  onPassAndPlay,
  onCreate,
  onJoin,
  onStart,
  onLeave,
}: IPlayTogether) => {
  const [typedName, setTypedName] = useState<string | null>(null);
  const [code, setCode] = useState<string>("");
  const [badCode, setBadCode] = useState<boolean>(false);
  /* only known in the browser, and only asked when the dialog is shown */
  const [supported, setSupported] = useState<boolean>(true);

  useEffect(() => {
    if (!isOpen) return;
    setSupported(canBroadcast());
    setTypedName(null);
    setBadCode(false);
  }, [isOpen]);

  const playerName = typedName ?? name;
  const joining = room?.status === "joining";
  const inside = room && (room.status === "lobby" || room.status === "playing");
  const ended = room?.status === "ended" && room.reason ? room.reason : null;
  const problem = badCode ? NO_ROOM : ended ? ENDED[ended] : "";

  const join = (event: React.FormEvent) => {
    event.preventDefault();
    /* a code that can not be one is not worth asking around for */
    setBadCode(!isRoomCode(code));
    if (isRoomCode(code)) onJoin(code, playerName);
  };

  return (
    <ModalTemplate label="Play together" isOpen={isOpen} onClose={onClose}>
      <div className="play-together">
        {inside ? (
          <Room room={room} onStart={onStart} onLeave={onLeave} />
        ) : (
          <>
            <h2 className="together-header">Play together</h2>

            <section className="way" aria-labelledby="together-device">
              <h3 id="together-device" className="way-title">
                On this device
              </h3>
              <p className="hint">
                Pass the device around. A match scores and you go again, a miss
                passes the turn.
              </p>
              <div className="pass-and-play">
                {Array.from({ length: MAX_PLAYERS - 1 }, (_, i) => i + 2).map(
                  (players) => (
                    <button
                      type="button"
                      key={players}
                      className="primary unstyled-button"
                      aria-label={`${players} players on this device`}
                      onClick={() => onPassAndPlay(players)}
                    >
                      {players}
                      <span className="unit">players</span>
                    </button>
                  )
                )}
              </div>
            </section>

            <section className="way" aria-labelledby="together-room">
              <h3 id="together-room" className="way-title">
                Room
              </h3>
              {!supported && (
                <p className="problem" role="alert">
                  This browser can not connect tabs, so there are no rooms here.
                </p>
              )}
              <label className="field">
                <span>Your name</span>
                <input
                  type="text"
                  className="room-name"
                  value={playerName}
                  maxLength={PLAYER_NAME_LENGTH}
                  autoComplete="off"
                  autoCapitalize="words"
                  spellCheck={false}
                  onChange={(event) => setTypedName(event.target.value)}
                />
              </label>
              <button
                type="button"
                className="primary create-room unstyled-button"
                disabled={!supported || joining}
                onClick={() => onCreate(playerName)}
              >
                Create a room
              </button>
              <form className="join" onSubmit={join}>
                <label className="field">
                  <span>Room code</span>
                  <input
                    type="text"
                    className="room-code-input"
                    value={code}
                    placeholder="4 letters"
                    autoComplete="off"
                    autoCapitalize="characters"
                    spellCheck={false}
                    enterKeyHint="go"
                    onChange={(event) => {
                      setCode(cleanRoomCode(event.target.value));
                      setBadCode(false);
                    }}
                  />
                </label>
                <button
                  type="submit"
                  className="primary join-room unstyled-button"
                  disabled={!supported || joining || code.length < 4}
                >
                  {joining ? "Looking" : "Join"}
                </button>
              </form>
              {problem && !joining && (
                <p className="problem" role="alert">
                  {problem}
                </p>
              )}
              <Limits />
            </section>
          </>
        )}
      </div>
    </ModalTemplate>
  );
};

export default PlayTogether;
