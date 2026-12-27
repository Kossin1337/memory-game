import { useEffect, useRef, useState } from "react";

import { IGameState } from "../game/gameReducer";
import { SpellId, SpellTier, tierOf } from "../game/spells";
import { play } from "../app/sound/engine";
import { useWalletContext } from "../app/components/wallet/WalletContext";

import { useGameEvents } from "./useGameEvents";

export interface IEvolved {
  spell: SpellId;
  tier: SpellTier;
  /* counts up, so that two in a row are two banners */
  key: number;
}

/* how long the news of a grown spell stays on the board */
export const EVOLVED_MS = 3800;

/*
 * Every spell that is cast on this device counts in its wallet: that is what
 * makes a spell grow. In a room only the casts of this tab's seat count. The
 * cast that takes a spell to its next tier is returned, for a while.
 */
export const useSpellGrowth = (game: IGameState, seat?: number) => {
  const { wallet, cast } = useWalletContext();
  const casts = useRef(wallet.casts);
  casts.current = wallet.casts;
  const [evolved, setEvolved] = useState<IEvolved | null>(null);

  useGameEvents(game, (event) => {
    if (event.type !== "cast") return;
    if (seat !== undefined && event.player !== seat) return;

    const before = casts.current[event.spell] ?? 0;
    /* two casts before the wallet has answered are still two */
    casts.current = { ...casts.current, [event.spell]: before + 1 };
    cast(event.spell);

    const tier = tierOf(before + 1);
    if (tier === tierOf(before)) return;
    setEvolved((last) => ({
      spell: event.spell,
      tier,
      key: (last?.key ?? 0) + 1,
    }));
    play("evolve");
  });

  useEffect(() => {
    if (!evolved) return;
    const timeout = setTimeout(() => setEvolved(null), EVOLVED_MS);
    return () => clearTimeout(timeout);
  }, [evolved]);

  return evolved;
};
