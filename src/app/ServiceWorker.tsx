"use client";

import { useEffect } from "react";

/* makes the game installable and playable offline, see public/sw.js */
export const ServiceWorker = () => {
  useEffect(() => {
    /* caching would only get in the way while developing */
    if (process.env.NODE_ENV !== "production") return;
    if (!("serviceWorker" in navigator)) return;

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
      } catch {
        /* not available (private mode, blocked): the game works without it */
      }
    };

    /* after load, so it does not compete with the first paint */
    if (document.readyState === "complete") register();
    else window.addEventListener("load", register, { once: true });
    return () => window.removeEventListener("load", register);
  }, []);

  return null;
};
