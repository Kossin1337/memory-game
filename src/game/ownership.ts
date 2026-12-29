import {
  DECKS,
  DIFFICULTIES,
  DeckId,
  DifficultyId,
  deckSupports,
  getDeck,
  getDifficulty,
} from "./config";
import { IShopItem, itemId } from "./shop";

/* answers for one shop item id, see owns in wallet.ts and useWallet.ts */
export type Owns = (id: string) => boolean;

export const ownsDeck = (owns: Owns, id: DeckId): boolean =>
  owns(itemId("deck", id));

export const ownsBoard = (owns: Owns, id: DifficultyId): boolean =>
  owns(itemId("board", id));

/* the deck to play instead of one that is not owned: the first that is */
export const ownedDeck = (id: DeckId, owns: Owns): DeckId =>
  ownsDeck(owns, id)
    ? id
    : (DECKS.find((deck) => ownsDeck(owns, deck.id))?.id ?? DECKS[0].id);

/*
 * The deck of the next game when decks are shuffled: another one the player
 * owns, never the same twice in a row unless it is the only one.
 */
export const nextDeck = (
  current: DeckId,
  owns: Owns,
  random: () => number = Math.random
): DeckId => {
  const others = DECKS.map(({ id }) => id).filter(
    (id) => id !== current && ownsDeck(owns, id)
  );
  if (others.length === 0) return ownedDeck(current, owns);
  return others[
    Math.min(others.length - 1, Math.floor(random() * others.length))
  ];
};

/*
 * The board to play instead of one that is not owned: the biggest owned one
 * below it, so that somebody who wanted a big board still gets one.
 */
export const ownedBoard = (id: DifficultyId, owns: Owns): DifficultyId => {
  if (ownsBoard(owns, id)) return id;

  const index = DIFFICULTIES.findIndex((board) => board.id === id);
  const smaller = DIFFICULTIES.slice(0, Math.max(0, index))
    .reverse()
    .find((board) => ownsBoard(owns, board.id));
  return (
    smaller?.id ??
    DIFFICULTIES.find((board) => ownsBoard(owns, board.id))?.id ??
    DIFFICULTIES[0].id
  );
};

interface IChoice {
  difficultyId: DifficultyId;
  deckId: DeckId;
}

/*
 * A saved board and deck, made playable: what is not owned gives way to
 * something that is. Returns the very same object when nothing has to change.
 * Ask only once the wallet has been read: until then everything counts as
 * owned (see useWallet) and nothing changes.
 */
export const ownedChoice = <T extends IChoice>(choice: T, owns: Owns): T => {
  const difficultyId = ownedBoard(getDifficulty(choice.difficultyId).id, owns);
  let deckId = ownedDeck(getDeck(choice.deckId).id, owns);
  if (!deckSupports(getDeck(deckId), getDifficulty(difficultyId))) {
    deckId = ownedDeck(DECKS[0].id, owns);
  }

  return difficultyId === choice.difficultyId && deckId === choice.deckId
    ? choice
    : { ...choice, difficultyId, deckId };
};

export type ItemState =
  | { state: "owned" }
  | { state: "buy" }
  /* missing: the sparks it takes on top of what is there */
  | { state: "short"; missing: number };

/* what the shop offers for an item: play it, buy it, or come back richer */
export const itemState = (
  item: IShopItem,
  sparks: number,
  owns: Owns
): ItemState => {
  if (owns(item.id)) return { state: "owned" };
  return sparks >= item.price
    ? { state: "buy" }
    : { state: "short", missing: item.price - sparks };
};
