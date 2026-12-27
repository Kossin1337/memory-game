import React, { CSSProperties } from "react";

import { Difficulty, EffectsId } from "../../../../game/config";
import { ICard } from "../../../../game/deck";
import { useReducedMotion } from "../../../../hooks/useReducedMotion";

import Card from "./Card";
import { moveFocus } from "./arrowKeys";
import { useBoardEffects } from "./useBoardEffects";
import { useBoardFit } from "./useBoardFit";

interface IGrid {
  difficulty: Difficulty;
  cards: ICard[];
  picked: string[];
  streak: number;
  effects: EffectsId;
  onFlip: (id: string) => void;
  /* with more players: the colour of the one whose turn it is */
  tint?: string;
  /* and of the one who found a card, by position */
  owners?: (string | undefined)[];
  /* shown over the board */
  children?: React.ReactNode;
}

const Grid = ({
  difficulty: { rows, cols },
  cards,
  picked,
  streak,
  effects,
  onFlip,
  tint,
  owners,
  children,
}: IGrid) => {
  const { ref, fit } = useBoardFit(rows, cols);
  const transposed = fit?.transposed ?? false;
  const level = useReducedMotion() ? "off" : effects;

  const positions = (wanted: (card: ICard) => boolean) =>
    cards.flatMap((card, index) => (wanted(card) ? index : []));
  const matched = positions((card) => card.matched);
  /* two face up cards that are not matched did not match */
  const wrong =
    picked.length === 2 ? positions(({ id }) => picked.includes(id)) : [];

  const canvas = useBoardEffects(ref, level, fit !== null, {
    matched,
    wrong,
    streak,
    finished: matched.length === cards.length,
    tint,
  });

  const style = fit && {
    "--rows": transposed ? cols : rows,
    "--cols": transposed ? rows : cols,
    "--card-size": `${fit.size}px`,
    "--gap": `${fit.gap}px`,
  };

  return (
    <div
      className={`grid-wrapper effects-${level}`}
      ref={ref}
      data-player-color={tint}
    >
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
              deal={{
                delay: (Math.floor(index / cols) + (index % cols)) * 0.05,
                /* looks random, and is the same on every render */
                spin: (((index * 37) % 9) - 4) * 20,
              }}
              wild={level === "wild"}
              flipped={card.matched || picked.includes(card.id)}
              wrong={wrong.includes(index)}
              owner={owners?.[index]}
              onFlip={onFlip}
            />
          ))}
        </div>
      )}
      {/* lightning and sparks, see boardEffects */}
      <canvas ref={canvas} className="board-effects" aria-hidden="true" />
      {level !== "off" && streak > 1 && (
        <span className="combo" key={matched.length} aria-hidden="true">
          Combo x{streak}
        </span>
      )}
      {children}
    </div>
  );
};

export default Grid;
