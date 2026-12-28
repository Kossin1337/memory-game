import React, { CSSProperties, useEffect, useRef, useState } from "react";

import { ISpellsState } from "../../../../game/casting";
import { Difficulty, EffectsId } from "../../../../game/config";
import { ICard } from "../../../../game/deck";
import { useReducedMotion } from "../../../../hooks/useReducedMotion";

import Card from "./Card";
import { moveFocus } from "./arrowKeys";
import { TOUCH_CARD_SIZE } from "./fitBoard";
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
  /* on a board with spells: what they show, light up and mark */
  magic?: ISpellsState | null;
  /* a spell waits for its card: a press on one casts it */
  aiming?: boolean;
  /* a ward is up for the player whose turn it is */
  warded?: boolean;
  /* told when the board is turned on its side, or back */
  onTransposed?: (transposed: boolean) => void;
  /* shown over the board */
  children?: React.ReactNode;
}

/* the whole deal takes about this long, however many cards there are */
const DEAL_SECONDS = 0.6;
const NO_MORE = { before: false, after: false };

const Grid = ({
  difficulty: { rows, cols, spells },
  cards,
  picked,
  streak,
  effects,
  onFlip,
  tint,
  owners,
  magic = null,
  aiming = false,
  warded = false,
  onTransposed,
  children,
}: IGrid) => {
  const { ref, fit } = useBoardFit(rows, cols, spells ? TOUCH_CARD_SIZE : 0);
  const transposed = fit?.transposed ?? false;
  const scroll = fit?.scroll ?? null;
  /* the edges that say there is more: of a board that goes both ways, down */
  const edge = scroll === "x" ? "x" : "y";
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
    magic,
    cards,
  });

  useEffect(() => {
    onTransposed?.(transposed);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [transposed]);

  /* a board that scrolls says on which sides there is more of it */
  const scroller = useRef<HTMLDivElement>(null);
  const [more, setMore] = useState(NO_MORE);
  useEffect(() => {
    const element = scroller.current;
    if (!element || !scroll) {
      setMore(NO_MORE);
      return;
    }
    const look = () => {
      const [at, shown, all] =
        scroll === "x"
          ? [element.scrollLeft, element.clientWidth, element.scrollWidth]
          : [element.scrollTop, element.clientHeight, element.scrollHeight];
      const before = at > 2;
      const after = at + shown < all - 2;
      setMore((previous) =>
        previous.before === before && previous.after === after
          ? previous
          : { before, after }
      );
    };
    look();
    element.addEventListener("scroll", look, { passive: true });
    return () => element.removeEventListener("scroll", look);
  }, [scroll, fit]);

  const across = transposed ? rows : cols;
  const down = transposed ? cols : rows;
  const style = fit && {
    "--rows": down,
    "--cols": across,
    "--card-size": `${fit.size}px`,
    "--gap": `${fit.gap}px`,
  };
  /* the size of all the cards together, for what is drawn around them */
  const span = (count: number) =>
    fit ? `${count * fit.size + (count - 1) * fit.gap}px` : "100%";
  const around = {
    "--board-width": span(across),
    "--board-height": span(down),
  } as React.CSSProperties;
  const step = Math.min(0.05, DEAL_SECONDS / Math.max(1, rows + cols - 2));
  const shown = magic?.reveal?.ids ?? [];
  const flash = magic?.reveal?.spell === "nova";
  const lit = magic?.echo?.ids ?? [];

  return (
    <div
      className={`grid-wrapper effects-${level} ${aiming ? "aiming" : ""} ${
        warded ? "warded" : ""
      }`}
      ref={ref}
      data-player-color={tint}
      data-scroll={scroll ?? undefined}
      style={around}
    >
      {style && (
        <div
          className={`board-scroll ${scroll ? `scroll-${scroll}` : ""}`}
          ref={scroller}
        >
          <div
            className={`card-grid grid-${cols} ${
              transposed ? "transposed" : ""
            }`}
            style={style as CSSProperties}
            onKeyDown={(event) => moveFocus(event, cols, transposed)}
          >
            {cards.map((card, index) => (
              <Card
                key={card.id}
                card={card}
                position={index + 1}
                delay={(Math.floor(index / cols) + (index % cols)) * step}
                /* looks random, and is the same on every render */
                spin={(((index * 37) % 9) - 4) * 20}
                wild={level === "wild"}
                flipped={card.matched || picked.includes(card.id)}
                wrong={wrong.includes(index)}
                forgiven={!!magic?.forgiving && wrong.includes(index)}
                shown={shown.includes(card.id)}
                flash={flash && shown.includes(card.id)}
                lit={lit.includes(card.id)}
                echoed={magic?.echo?.target === card.id}
                mark={magic?.marks[card.id]}
                owner={owners?.[index]}
                onFlip={onFlip}
              />
            ))}
          </div>
        </div>
      )}
      {scroll && (
        <>
          <span
            className={`scroll-more ${edge} before ${more.before ? "on" : ""}`}
            aria-hidden="true"
          />
          <span
            className={`scroll-more ${edge} after ${more.after ? "on" : ""}`}
            aria-hidden="true"
          />
        </>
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
