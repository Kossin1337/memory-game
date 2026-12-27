import React, { CSSProperties } from "react";

import { Difficulty } from "../../../../game/config";
import { ICard } from "../../../../game/deck";

import Card from "./Card";

interface IGrid {
  difficulty: Difficulty;
  cards: ICard[];
  picked: string[];
  onFlip: (id: string) => void;
}

const Grid = ({ difficulty: { rows, cols }, cards, picked, onFlip }: IGrid) => {
  return (
    <div
      className={`card-grid grid-${cols}`}
      style={{ "--rows": rows, "--cols": cols } as CSSProperties}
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
  );
};

export default Grid;
