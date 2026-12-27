import React, { useEffect, useRef, useState } from "react";

import { formatCompact } from "../../../game/compact";
import { useReducedMotion } from "../../../hooks/useReducedMotion";
import { SparkIcon } from "../wallet/Sparks";
import { useWalletContext } from "../wallet/WalletContext";

import { openShop } from "./openShop";
import { useCount } from "./useCount";

import "./BalanceChip.scss";

const PULSE_MS = 900;

/* the sparks of the player, in the header: a way into the shop */
const BalanceChip = () => {
  const { wallet, ready } = useWalletContext();
  const reducedMotion = useReducedMotion();
  const { sparks } = wallet;
  const shown = useCount(sparks, ready && !reducedMotion);

  /* sparks that arrive are noticed, the ones read from storage are not */
  const [gained, setGained] = useState(false);
  const before = useRef<number | null>(null);
  useEffect(() => {
    if (!ready) return;
    const previous = before.current;
    before.current = sparks;
    if (previous === null || sparks <= previous) {
      setGained(false);
      return;
    }

    setGained(true);
    const timeout = setTimeout(() => setGained(false), PULSE_MS);
    return () => clearTimeout(timeout);
  }, [ready, sparks]);

  return (
    <button
      type="button"
      className={`balance-chip unstyled-button ${gained ? "gained" : ""}`}
      aria-label={`Shop. You have ${sparks} ${
        sparks === 1 ? "spark" : "sparks"
      }`}
      title={`${sparks.toLocaleString("en-US")} sparks`}
      onClick={() => openShop()}
    >
      <span className="sparks balance" data-ready={ready}>
        <SparkIcon />
        <span className="balance-amount">{formatCompact(shown)}</span>
      </span>
    </button>
  );
};

export default BalanceChip;
