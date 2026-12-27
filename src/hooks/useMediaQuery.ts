import { useEffect, useLayoutEffect, useState } from "react";

/* before the first paint in the browser: no frame with the wrong layout */
const useBrowserLayoutEffect =
  typeof window === "undefined" ? useEffect : useLayoutEffect;

/* whether a media query matches, and it follows the window. False at first */
export const useMediaQuery = (query: string): boolean => {
  const [matches, setMatches] = useState(false);

  useBrowserLayoutEffect(() => {
    const media = window.matchMedia(query);
    const sync = () => setMatches(media.matches);
    sync();

    media.addEventListener("change", sync);
    return () => media.removeEventListener("change", sync);
  }, [query]);

  return matches;
};
