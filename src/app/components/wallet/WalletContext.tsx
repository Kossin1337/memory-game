"use client";

import React, { createContext, useContext } from "react";

import { emptyWallet } from "../../../game/wallet";
import { useWallet } from "../../../hooks/useWallet";

type WalletContextValue = ReturnType<typeof useWallet>;

const WalletContext = createContext<WalletContextValue>({
  wallet: emptyWallet(),
  ready: false,
  pay: () => undefined,
  earn: () => undefined,
  buy: () => ({ ok: false, reason: "unknown", wallet: emptyWallet() }),
  cast: () => undefined,
  owns: () => true,
});

/* sparks and what they bought, for whoever needs to know */
export const useWalletContext = () => useContext(WalletContext);

export const WalletProvider = ({ children }: { children: React.ReactNode }) => {
  const wallet = useWallet();
  return (
    <WalletContext.Provider value={wallet}>{children}</WalletContext.Provider>
  );
};
