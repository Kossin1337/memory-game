import { DECKS, DIFFICULTIES, DeckId, DifficultyId } from "./config";
import { SPELLS } from "./spells";

/*
 * What sparks buy. An item with price 0 belongs to everybody from the start.
 * Item ids are "<kind>:<ref>", the ref being the id of the deck, board or
 * spell: "deck:neon", "board:titan", "spell:chain".
 */
export type ShopKind = "deck" | "board" | "spell";

export interface IShopItem {
  id: string;
  kind: ShopKind;
  ref: string;
  name: string;
  price: number;
}

export const DECK_PRICES: Record<DeckId, number> = {
  ghosts: 0,
  monsters: 0,
  neon: 300,
  trippy: 300,
  freaks: 450,
  vices: 450,
  pixel: 300,
  origami: 300,
  glass: 450,
  arcana: 450,
};

export const BOARD_PRICES: Record<DifficultyId, number> = {
  easy: 0,
  casual: 0,
  hard: 0,
  ultra: 0,
  mega: 0,
  giga: 400,
  titan: 900,
};

/*
 * How many cards of a deck are shown before it is played, as its picture in
 * the shop. The service worker keeps exactly these for every deck: PREVIEW in
 * public/sw.js.
 */
export const DECK_PREVIEW = 3;

export const itemId = (kind: ShopKind, ref: string): string => `${kind}:${ref}`;

export const SHOP_ITEMS: readonly IShopItem[] = [
  ...DECKS.map(({ id, label }) => ({
    id: itemId("deck", id),
    kind: "deck" as const,
    ref: id,
    name: label,
    price: DECK_PRICES[id],
  })),
  ...DIFFICULTIES.map(({ id, label }) => ({
    id: itemId("board", id),
    kind: "board" as const,
    ref: id,
    name: label,
    price: BOARD_PRICES[id],
  })),
  ...SPELLS.map(({ id, name, price }) => ({
    id: itemId("spell", id),
    kind: "spell" as const,
    ref: id,
    name,
    price,
  })),
];

export const getItem = (id: string): IShopItem | undefined =>
  SHOP_ITEMS.find((item) => item.id === id);
