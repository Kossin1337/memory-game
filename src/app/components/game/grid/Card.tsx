import React from "react";
import Image from "next/image";
import { motion } from "framer-motion";

import { CARD_BACK } from "../../../../game/config";
import { ICard } from "../../../../game/deck";
import { IDeal, cardVariant, wildCardVariant } from "../../../motion";

import "./Card.scss";

interface ICardProps {
  card: ICard;
  position: number;
  deal: IDeal;
  /* thrown onto the board instead of fading in */
  wild: boolean;
  flipped: boolean;
  /* face up next to a card it does not match */
  wrong: boolean;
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
  deal,
  wild,
  flipped,
  wrong,
  owner,
  onFlip,
}: ICardProps) => {
  const state = card.matched ? "matched" : flipped ? "face up" : "face down";

  return (
    <motion.button
      type="button"
      className={`card unstyled-button ${flipped ? "flipped" : ""} ${
        card.matched ? "matched" : ""
      } ${wrong ? "wrong" : ""}`}
      aria-label={`Card ${position}: ${
        flipped ? `${cardName(card.src)}, ` : ""
      }${state}`}
      data-player-color={owner}
      onClick={() => onFlip(card.id)}
      variants={wild ? wildCardVariant : cardVariant}
      custom={deal}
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
        </span>
      </span>
    </motion.button>
  );
};

export default Card;
