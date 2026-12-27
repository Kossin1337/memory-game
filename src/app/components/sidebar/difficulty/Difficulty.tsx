import React from "react";

import {
  DIFFICULTIES,
  Difficulty,
  DifficultyId,
} from "../../../../game/config";
import { ownsBoard } from "../../../../game/ownership";
import { BOARD_PRICES, itemId } from "../../../../game/shop";

import { LockIcon } from "../../shop/icons";
import { openShop } from "../../shop/openShop";
import { Sparks } from "../../wallet/Sparks";
import { SpellIcon } from "../../wallet/SpellIcon";
import { useWalletContext } from "../../wallet/WalletContext";

import "./Difficulty.scss";

interface IDifficulty {
  selected: DifficultyId;
  onSelect: (id: DifficultyId) => void;
}

const CLASSIC = DIFFICULTIES.filter(({ spells }) => !spells);
const BIG = DIFFICULTIES.filter(({ spells }) => spells);

const Difficulty = ({ selected, onSelect }: IDifficulty) => {
  const { owns } = useWalletContext();

  /* a board that is owned is chosen, any other leads to the shop */
  const box = ({ id, label, rows, cols }: Difficulty) => {
    const size = `${rows}x${cols}`;
    if (ownsBoard(owns, id)) {
      return (
        <button
          type="button"
          key={id}
          className={`dif-box unstyled-button ${id}`}
          aria-pressed={id === selected}
          onClick={() => onSelect(id)}
        >
          <span className="type">{label}</span>
          <span className="value">{size}</span>
        </button>
      );
    }

    const price = BOARD_PRICES[id];
    return (
      <button
        type="button"
        key={id}
        className={`dif-box unstyled-button ${id} locked`}
        aria-label={`${label} ${size}, locked: ${price} sparks. Open the shop`}
        aria-haspopup="dialog"
        onClick={() => openShop(itemId("board", id))}
      >
        <span className="type">{label}</span>
        <span className="value">{size}</span>
        <span className="dif-price">
          <LockIcon />
          <Sparks amount={price} />
        </span>
      </button>
    );
  };

  return (
    <div className="dif-levels">
      {CLASSIC.map(box)}
      <p className="dif-group">
        <span className="dif-group-name">BIG BOARDS</span>
        <span className="dif-spells">
          <SpellIcon id="nova" />
          spells
        </span>
      </p>
      {BIG.map(box)}
    </div>
  );
};

export default Difficulty;
