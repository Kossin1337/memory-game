import React from "react";

import "./PlayAgainButton.scss";

interface IPlayAgainButton {
  onClick: () => void;
}

const PlayAgainButton = ({ onClick }: IPlayAgainButton) => {
  return (
    <button type="button" className="play-again-button" onClick={onClick}>
      <span>NEW GAME</span>
    </button>
  );
};

export default PlayAgainButton;
