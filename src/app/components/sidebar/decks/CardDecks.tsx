import React from "react";
import Image from "next/image";

import { DECKS, DeckId } from "../../../../game/config";
import { ownsDeck } from "../../../../game/ownership";
import { DECK_PRICES, itemId } from "../../../../game/shop";

import { LockIcon, ShuffleIcon } from "../../shop/icons";
import { openShop } from "../../shop/openShop";
import { SparkIcon, Sparks } from "../../wallet/Sparks";
import { useWalletContext } from "../../wallet/WalletContext";

import "./CardDecks.scss";

interface ICardDecks {
  selected: DeckId;
  onSelect: (id: DeckId) => void;
  /* New Game deals another owned deck */
  shuffle: boolean;
  onShuffle: (on: boolean) => void;
}

const CardDecks = ({ selected, onSelect, shuffle, onShuffle }: ICardDecks) => {
  const { owns } = useWalletContext();

  return (
    <div className="decks-wrapper">
      <div className="decks">
        {DECKS.map(({ id, label, images }) => {
          const picture = (
            <Image
              className="image"
              src={images[0]}
              width={64}
              height={64}
              alt=""
            />
          );

          /* a deck that is owned is chosen, any other leads to the shop */
          if (ownsDeck(owns, id)) {
            return (
              <button
                type="button"
                key={id}
                className="deck unstyled-button"
                aria-pressed={id === selected}
                onClick={() => onSelect(id)}
              >
                {picture}
                <span className="col">
                  <span className="deck-name">{label}</span>
                  <span className="deck-count">{images.length} cards</span>
                </span>
              </button>
            );
          }

          const price = DECK_PRICES[id];
          return (
            <button
              type="button"
              key={id}
              className="deck unstyled-button locked"
              aria-label={`${label}, locked: ${price} sparks. Open the shop`}
              aria-haspopup="dialog"
              onClick={() => openShop(itemId("deck", id))}
            >
              {picture}
              <span className="col">
                <span className="deck-name">{label}</span>
                <span className="deck-price">
                  <LockIcon />
                  <Sparks amount={price} />
                </span>
              </span>
            </button>
          );
        })}
        <button
          type="button"
          className="deck-shuffle unstyled-button"
          role="switch"
          aria-checked={shuffle}
          aria-label="Shuffle: New Game deals another of your decks"
          onClick={() => onShuffle(!shuffle)}
        >
          <ShuffleIcon />
          <span className="col">
            <span className="deck-name">SHUFFLE</span>
            <span className="deck-shuffle-text">Another deck every game</span>
          </span>
          <span className="switch-track" aria-hidden="true">
            <span className="switch-knob" />
          </span>
        </button>
        <button
          type="button"
          className="deck-shop unstyled-button"
          aria-haspopup="dialog"
          onClick={() => openShop("deck")}
        >
          <span className="col">
            <span className="deck-name">SHOP</span>
            <span className="deck-shop-text">Decks, boards, spells</span>
          </span>
          <span className="image">
            <SparkIcon />
          </span>
        </button>
      </div>
    </div>
  );
};

export default CardDecks;
