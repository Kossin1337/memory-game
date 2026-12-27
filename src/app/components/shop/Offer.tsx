import React, { useRef } from "react";

import { ItemState } from "../../../game/ownership";
import { IShopItem } from "../../../game/shop";
import { Sparks } from "../wallet/Sparks";

import { CheckIcon } from "./icons";

/* a double click is one decision, not two: the second press has to wait */
const SECOND_PRESS_MS = 350;

interface IOffer {
  item: IShopItem;
  state: ItemState;
  /* Buy was pressed, the next press pays */
  confirming: boolean;
  onBuy: () => void;
  onConfirm: () => void;
  onCancel: () => void;
  /* pressed without the sparks for it */
  onRefuse: () => void;
  /* for what can be played right away once it is owned: decks and boards */
  onPlay?: () => void;
}

/* the price of an item, or that it is owned, and what can be done about it */
const Offer = ({
  item,
  state,
  confirming,
  onBuy,
  onConfirm,
  onCancel,
  onRefuse,
  onPlay,
}: IOffer) => {
  const pressedAt = useRef(0);
  const owned = state.state === "owned";
  const short = state.state === "short";
  const noteId = `shop-note-${item.kind}-${item.ref}`;

  const press = () => {
    const now = performance.now();
    const early = now - pressedAt.current < SECOND_PRESS_MS;

    if (owned) {
      /* not with the click that has just paid for it */
      if (!early) onPlay?.();
    } else if (short) {
      onRefuse();
    } else if (!confirming) {
      pressedAt.current = now;
      onBuy();
    } else if (!early) {
      pressedAt.current = now;
      onConfirm();
    }
  };

  const label = owned
    ? `Play ${item.name}`
    : confirming
      ? `Confirm: pay ${item.price} sparks for ${item.name}`
      : `Buy ${item.name} for ${item.price} sparks`;

  return (
    <div className="item-offer">
      <div className="item-price">
        {owned ? (
          item.price === 0 ? (
            <span className="item-tag free">Free</span>
          ) : (
            <span className="item-tag owned">
              <CheckIcon />
              Owned
            </span>
          )
        ) : (
          <Sparks amount={item.price} />
        )}
        {short && (
          <span className="item-missing" id={noteId}>
            {state.missing.toLocaleString("en-US")} more needed
          </span>
        )}
      </div>
      {(!owned || onPlay) && (
        <button
          type="button"
          className={`item-action ${
            owned ? "play" : confirming ? "confirm" : "buy"
          }`}
          aria-label={label}
          aria-disabled={short || undefined}
          aria-describedby={short ? noteId : undefined}
          data-confirm={confirming ? item.id : undefined}
          /* a purchase and a refusal have a sound of their own */
          data-sound={confirming || short ? "none" : undefined}
          onClick={press}
          onBlur={confirming ? onCancel : undefined}
          /* a key that is held down must not buy and play in one go */
          onKeyDown={(e) => e.repeat && e.preventDefault()}
        >
          {owned ? "Play" : confirming ? "Confirm" : "Buy"}
        </button>
      )}
    </div>
  );
};

export default Offer;
