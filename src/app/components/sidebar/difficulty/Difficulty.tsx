import React from "react";

import { DIFFICULTIES, DifficultyId } from "../../../../game/config";

import "./Difficulty.scss";

interface IDifficulty {
  selected: DifficultyId;
  onSelect: (id: DifficultyId) => void;
}

const Difficulty = ({ selected, onSelect }: IDifficulty) => {
  return (
    <div className="dif-levels">
      {DIFFICULTIES.map(({ id, label, rows, cols }) => (
        <button
          type="button"
          key={id}
          className={`dif-box unstyled-button ${id}`}
          aria-pressed={id === selected}
          onClick={() => onSelect(id)}
        >
          <span className="type">{label}</span>
          <span className="value">
            {rows}x{cols}
          </span>
        </button>
      ))}
    </div>
  );
};

export default Difficulty;
