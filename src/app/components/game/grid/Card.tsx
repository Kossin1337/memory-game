import React from "react";
import Image from "next/image";
import { motion } from "framer-motion";

import { CARD_BACK } from "../../../../game/config";
import { ICard } from "../../../../game/deck";
import { cardVariant } from "../../../motion";

import "./Card.scss";

interface ICardProps {
  card: ICard;
  position: number;
  delay: number;
  flipped: boolean;
  onFlip: (id: string) => void;
}

/* "/images/zippo-1.webp" -> "zippo 1" */
const cardName = (src: string) =>
  src.slice(src.lastIndexOf("/") + 1, src.lastIndexOf(".")).replace("-", " ");

const Card = ({ card, position, delay, flipped, onFlip }: ICardProps) => {
  const state = card.matched ? "matched" : flipped ? "face up" : "face down";

  return (
    <motion.button
      type="button"
      className={`card unstyled-button ${flipped ? "flipped" : ""} ${
        card.matched ? "matched" : ""
      }`}
      aria-label={`Card ${position}: ${
        flipped ? `${cardName(card.src)}, ` : ""
      }${state}`}
      onClick={() => onFlip(card.id)}
      variants={cardVariant}
      custom={delay}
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
            priority
            draggable={false}
          />
          <Image
            className="front"
            width={200}
            height={200}
            src={card.src}
            alt=""
            priority
            draggable={false}
          />
        </span>
      </span>
    </motion.button>
  );
};

export default Card;
