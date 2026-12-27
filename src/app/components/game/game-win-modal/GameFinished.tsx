import React from "react";
import ModalTemplate from "../../modal/ModalTemplate";

import "./GameFinished.scss";

interface IGameFinished {
  turns: number;
  time: string;
  isOpen: boolean;
  onClose: () => void;
  onNewGame: () => void;
}

const GameFinished = ({
  turns,
  time,
  isOpen,
  onClose,
  onNewGame,
}: IGameFinished) => {
  return (
    <ModalTemplate label="You won" isOpen={isOpen} onClose={onClose}>
      <div className="game-finished">
        <span className="title">CONGRATULATIONS YOU WON</span>
        <span>Turns: {turns}</span>
        <span>Time: {time}</span>
        <button type="button" className="unstyled-button" onClick={onNewGame}>
          PLAY AGAIN
        </button>
      </div>
    </ModalTemplate>
  );
};

export default GameFinished;
