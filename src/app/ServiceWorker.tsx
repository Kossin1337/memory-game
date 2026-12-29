"use client";

import { useEffect } from "react";

/* how long the page is left alone before the other decks are fetched */
const KEEP_DECKS_AFTER_MS = 6000;

/* makes the game installable and playable offline, see public/sw.js */
export const ServiceWorker = () => {
  useEffect(() => {
    /* caching would only get in the way while developing */
    if (process.env.NODE_ENV !== "production") return;
    if (!("serviceWorker" in navigator)) return;

    let later: ReturnType<typeof setTimeout> | undefined;

    const register = async () => {
      try {
        await navigator.serviceWorker.register(
          `/sw.js?v=${process.env.NEXT_PUBLIC_BUILD_ID}`
        );
        const { active } = await navigator.serviceWorker.ready;
        active?.postMessage({
          type: "cache",
          urls: performance.getEntriesByType("resource").map((e) => e.name),
        });

        /* a big board borrows from every deck: all of them, a few megabytes,
           but not from somebody who asked their device to save data */
        const connection = (
          navigator as Navigator & { connection?: { saveData?: boolean } }
        ).connection;
        if (connection?.saveData) return;
        later = setTimeout(
          () => active?.postMessage({ type: "decks" }),
          KEEP_DECKS_AFTER_MS
        );
      } catch {
        /* not available (private mode, blocked): the game works without it */
      }
    };

    /* after load, so it does not compete with the first paint */
    if (document.readyState === "complete") register();
    else window.addEventListener("load", register, { once: true });
    return () => {
      window.removeEventListener("load", register);
      clearTimeout(later);
    };
  }, []);

  return null;
};
