import React, { CSSProperties } from "react";

import { Difficulty } from "../../../../game/config";
import { ICard } from "../../../../game/deck";

import Card from "./Card";
import { moveFocus } from "./arrowKeys";
import { useBoardEffects } from "./useBoardEffects";
import { useBoardFit } from "./useBoardFit";

interface IGrid {
  difficulty: Difficulty;
  cards: ICard[];
  picked: string[];
  effects: boolean;
  onFlip: (id: string) => void;
}

const Grid = ({
  difficulty: { rows, cols },
  cards,
  picked,
  effects,
  onFlip,
}: IGrid) => {
  const { ref, fit } = useBoardFit(rows, cols);
  const transposed = fit?.transposed ?? false;

  const matched = cards.flatMap((card, index) => (card.matched ? index : []));
  const canvas = useBoardEffects(ref, effects && fit !== null, matched);

  const style = fit && {
    "--rows": transposed ? cols : rows,
    "--cols": transposed ? rows : cols,
    "--card-size": `${fit.size}px`,
    "--gap": `${fit.gap}px`,
  };

  return (
    <div className="grid-wrapper" ref={ref}>
      {style && (
        <div
          className={`card-grid grid-${cols} ${transposed ? "transposed" : ""}`}
          style={style as CSSProperties}
          onKeyDown={(event) => moveFocus(event, cols, transposed)}
        >
          {cards.map((card, index) => (
            <Card
              key={card.id}
              card={card}
              position={index + 1}
              delay={(Math.floor(index / cols) + (index % cols)) * 0.05}
              flipped={card.matched || picked.includes(card.id)}
              onFlip={onFlip}
            />
          ))}
        </div>
      )}
      {/* lightning, see useBoardEffects */}
      <canvas ref={canvas} className="board-effects" aria-hidden="true" />
    </div>
  );
};

export default Grid;
