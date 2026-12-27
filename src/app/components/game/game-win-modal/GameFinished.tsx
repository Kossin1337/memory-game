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
  /* the ranking of a game with more than one player, in place of the title */
  ranking?: React.ReactNode;
}

const GameFinished = ({
  turns,
  time,
  isOpen,
  onClose,
  onNewGame,
  ranking,
}: IGameFinished) => {
  return (
    <ModalTemplate
      label={ranking ? "Game over" : "You won"}
      isOpen={isOpen}
      onClose={onClose}
    >
      <div className="game-finished">
        {ranking ?? <h2 className="title">CONGRATULATIONS YOU WON</h2>}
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
