import React, { memo } from "react";
import Image from "next/image";
import { motion } from "framer-motion";

import { CARD_BACK } from "../../../../game/config";
import { ICard } from "../../../../game/deck";
import { cardVariant, wildCardVariant } from "../../../motion";

import "./Card.scss";

interface ICardProps {
  card: ICard;
  position: number;
  /* seconds before it is dealt, and the degrees it spins by on the way */
  delay: number;
  spin: number;
  /* thrown onto the board instead of fading in */
  wild: boolean;
  flipped: boolean;
  /* face up next to a card it does not match */
  wrong: boolean;
  /* and a ward has taken that miss */
  forgiven?: boolean;
  /* face up for a moment because a spell shows it */
  shown?: boolean;
  /* one of the cells an Echo lights up, or the card it was cast on */
  lit?: boolean;
  echoed?: boolean;
  /* the number it shares with the other card of a forgiven miss */
  mark?: number;
  /* the colour of the player who found it, in a game with more players */
  owner?: string;
  onFlip: (id: string) => void;
}

/* "/ghosts/pirate.png" -> "pirate" */
const cardName = (src: string) =>
  src.slice(src.lastIndexOf("/") + 1, src.lastIndexOf(".")).replace("-", " ");

const Card = ({
  card,
  position,
  delay,
  spin,
  wild,
  flipped,
  wrong,
  forgiven = false,
  shown = false,
  lit = false,
  echoed = false,
  mark,
  owner,
  onFlip,
}: ICardProps) => {
  const up = flipped || shown;
  const state = card.matched
    ? "matched"
    : shown
      ? "shown by a spell"
      : flipped
        ? "face up"
        : "face down";
  const notes = [
    lit ? "lit by Echo" : "",
    echoed ? "Echo was cast on it" : "",
    mark && !up ? `marked ${mark}` : "",
  ].filter(Boolean);

  return (
    <motion.button
      type="button"
      className={`card unstyled-button ${up ? "flipped" : ""} ${
        card.matched ? "matched" : ""
      } ${wrong ? (forgiven ? "forgiven" : "wrong") : ""} ${
        shown ? "shown" : ""
      } ${lit ? "lit" : ""} ${echoed ? "echoed" : ""}`}
      aria-label={`Card ${position}: ${
        up ? `${cardName(card.src)}, ` : ""
      }${[state, ...notes].join(", ")}`}
      data-player-color={owner}
      data-mark={mark}
      onClick={() => onFlip(card.id)}
      variants={wild ? wildCardVariant : cardVariant}
      custom={{ delay, spin }}
      initial="hidden"
      animate="display"
    >
      <span className="card-tilt">
        <span className="card-inner">
          <Image
            className="back"
            width={200}
            height={200}
            src={CARD_BACK}
            alt=""
            loading="eager"
            draggable={false}
          />
          <Image
            className="front"
            width={200}
            height={200}
            src={card.src}
            alt=""
            /* fetched with the board, long before the card is turned */
            loading="eager"
            draggable={false}
          />
          {mark !== undefined && (
            <span className="card-mark" aria-hidden="true">
              {mark}
            </span>
          )}
        </span>
      </span>
    </motion.button>
  );
};

/* a big board has ninety of them and one changes at a time */
export default memo(Card);
