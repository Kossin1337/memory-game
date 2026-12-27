import { useCallback } from "react";

import { SpellId, SpellTier, tierOf as tierAfter } from "../game/spells";
import { useWalletContext } from "../app/components/wallet/WalletContext";

/*
 * The spells of the player on this device: which ones they own and how far
 * each has grown. A spell grows by being cast, the wallet keeps the count.
 */
export const useSpellTiers = () => {
  const { wallet, owns: ownsItem } = useWalletContext();
  const { casts } = wallet;

  const tierOf = useCallback(
    (spell: SpellId): SpellTier => tierAfter(casts[spell] ?? 0),
    [casts]
  );
  const owns = useCallback(
    (spell: SpellId) => ownsItem(`spell:${spell}`),
    [ownsItem]
  );

  return { tierOf, owns, casts };
};
