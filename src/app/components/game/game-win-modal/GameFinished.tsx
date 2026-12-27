import React from "react";
import ModalTemplate from "../../modal/ModalTemplate";
import ResultDetails from "../../statistics/ResultDetails";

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
        <h2 className="title">CONGRATULATIONS YOU WON</h2>
        <div className="results">
          <span className="result">Turns: {turns}</span>
          <span className="result">Time: {time}</span>
        </div>
        <ResultDetails />
        <button type="button" className="unstyled-button" onClick={onNewGame}>
          PLAY AGAIN
        </button>
      </div>
    </ModalTemplate>
  );
};

export default GameFinished;
