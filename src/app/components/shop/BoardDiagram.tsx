import React from "react";

import { DIFFICULTIES } from "../../../game/config";

const CELL = 10;
const GAP = 2;
/* every board is drawn at the same scale: a bigger board is a bigger drawing */
const MOST_COLS = Math.max(...DIFFICULTIES.map(({ cols }) => cols));
const MOST_ROWS = Math.max(...DIFFICULTIES.map(({ rows }) => rows));

interface IBoardDiagram {
  rows: number;
  cols: number;
}

/* the cards of a board, as small squares */
const BoardDiagram = ({ rows, cols }: IBoardDiagram) => {
  const left = ((MOST_COLS - cols) * CELL) / 2;
  const top = ((MOST_ROWS - rows) * CELL) / 2;

  return (
    <svg
      className="board-diagram"
      viewBox={`0 0 ${MOST_COLS * CELL} ${MOST_ROWS * CELL}`}
      aria-hidden="true"
      focusable="false"
    >
      {Array.from({ length: rows * cols }, (_, index) => (
        <rect
          key={index}
          x={left + (index % cols) * CELL + GAP / 2}
          y={top + Math.floor(index / cols) * CELL + GAP / 2}
          width={CELL - GAP}
          height={CELL - GAP}
          rx="1.5"
        />
      ))}
    </svg>
  );
};

export default BoardDiagram;
