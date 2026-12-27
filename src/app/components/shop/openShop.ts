import { ShopKind, getItem } from "../../../game/shop";

/*
 * Anything can send a player to the shop without knowing where it lives: a
 * CustomEvent on window. Its detail says where the shop should open: the id
 * of an item ("spell:chain", "deck:neon"), or just a kind ("deck", "board",
 * "spell") for that section. Nothing at all opens the shop where it was.
 */
export const OPEN_SHOP_EVENT = "memory-game:open-shop";

export const openShop = (target?: string): void => {
  window.dispatchEvent(new CustomEvent(OPEN_SHOP_EVENT, { detail: target }));
};

const KINDS: readonly ShopKind[] = ["deck", "board", "spell"];

/* what an event asks for: a section, and maybe an item in it */
export const shopTarget = (
  detail: unknown
): { kind: ShopKind | null; item: string | null } => {
  if (typeof detail !== "string") return { kind: null, item: null };

  const item = getItem(detail);
  if (item) return { kind: item.kind, item: item.id };
  const kind = KINDS.find((name) => name === detail) ?? null;
  return { kind, item: null };
};
