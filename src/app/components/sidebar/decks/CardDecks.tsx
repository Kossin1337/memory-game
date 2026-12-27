import React from "react";
import Image from "next/image";

import { DECKS, DeckId } from "../../../../game/config";

import "./CardDecks.scss";

interface ICardDecks {
  selected: DeckId;
  onSelect: (id: DeckId) => void;
}

const CardDecks = ({ selected, onSelect }: ICardDecks) => {
  return (
    <div className="decks-wrapper">
      <div className="decks">
        {DECKS.map(({ id, label, images }) => (
          <button
            type="button"
            key={id}
            className="deck unstyled-button"
            aria-pressed={id === selected}
            onClick={() => onSelect(id)}
          >
            <span className="col">
              <span className="deck-name">{label}</span>
              <span className="deck-count">{images.length}</span>
            </span>
            <Image
              className="image"
              src={images[0]}
              width={60}
              height={60}
              alt=""
            />
          </button>
        ))}
        {/* unlocked by logging in, once there are accounts */}
        <div className="deck logout">
          <div className="col">
            <span className="deck-name">LOG-IN</span>
            <span className="deck-count">---</span>
          </div>
          <div className="image"></div>
        </div>
      </div>
    </div>
  );
};

export default CardDecks;
