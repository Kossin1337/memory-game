import React from "react";

import { SpellId } from "../../../game/spells";

/* drawn for this game on a 24 by 24 grid, in the colour of the text */
const SHAPES: Record<SpellId, React.ReactNode> = {
  /* an eye that opens with a flash */
  glimpse: (
    <>
      <path d="M2.5 14s3.5-5.5 9.5-5.5 9.5 5.5 9.5 5.5-3.5 5.5-9.5 5.5S2.5 14 2.5 14z" />
      <circle cx="12" cy="14" r="2.5" />
      <path d="M12 2.5V5M5.5 4l1.5 2.2M18.5 4 17 6.2" />
    </>
  ),
  /* a shield with a stone set in it */
  ward: (
    <>
      <path d="M12 2.5 4.5 5.5v6c0 4.7 3.1 8.2 7.5 10 4.4-1.8 7.5-5.3 7.5-10v-6z" />
      <path d="m12 8 2.6 3.7L12 15.4l-2.6-3.7z" />
    </>
  ),
  /* a call that comes back from where the twin is */
  echo: (
    <>
      <circle cx="5" cy="12" r="1.9" fill="currentColor" stroke="none" />
      <path d="M9.5 8.5a5 5 0 0 1 0 7" />
      <path d="M13 5.5a9.2 9.2 0 0 1 0 13" />
      <path d="M16.5 2.5a13.4 13.4 0 0 1 0 19" />
    </>
  ),
  /* a bolt, and the smaller one it jumps on with */
  chain: (
    <>
      <path d="M13 2 6 12h5l-1.5 6.5L17 9h-5z" />
      <path d="M17.5 13.5 15 17.5h3L16.5 22" />
    </>
  ),
  /* a star that bursts */
  nova: (
    <>
      <path d="M12 1.5l1.5 6.9 3.4-1.3-1.3 3.4 6.9 1.5-6.9 1.5 1.3 3.4-3.4-1.3-1.5 6.9-1.5-6.9-3.4 1.3 1.3-3.4L1.5 12l6.9-1.5-1.3-3.4 3.4 1.3z" />
      <circle cx="12" cy="12" r="1.4" fill="currentColor" stroke="none" />
    </>
  ),
};

interface ISpellIcon {
  id: SpellId;
  className?: string;
}

/* the mark of a spell, for the shop and the spell bar */
export const SpellIcon = ({ id, className = "" }: ISpellIcon) => (
  <svg
    className={`spell-icon ${className}`.trim()}
    viewBox="0 0 24 24"
    fill="none"
    stroke="currentColor"
    strokeWidth="1.75"
    strokeLinecap="round"
    strokeLinejoin="round"
    aria-hidden="true"
    focusable="false"
  >
    {SHAPES[id]}
  </svg>
);
