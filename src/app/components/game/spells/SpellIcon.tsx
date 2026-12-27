import React from "react";

import { SpellId } from "../../../../game/spells";

/* drawn for this game: one sign for every spell, in the colour of its text */
const SHAPES: Record<SpellId, React.ReactNode> = {
  /* an eye */
  glimpse: (
    <>
      <path
        d="M2 12c2.6-4.4 6-6.6 10-6.6S19.4 7.6 22 12c-2.6 4.4-6 6.6-10 6.6S4.6 16.4 2 12Z"
        fill="none"
        stroke="currentColor"
        strokeWidth="2"
        strokeLinejoin="round"
      />
      <circle cx="12" cy="12" r="3.2" fill="currentColor" />
    </>
  ),
  /* a shield */
  ward: (
    <>
      <path
        d="M12 2.5 20 5.5v6c0 4.8-3.2 8.4-8 10-4.8-1.6-8-5.2-8-10v-6l8-3Z"
        fill="none"
        stroke="currentColor"
        strokeWidth="2"
        strokeLinejoin="round"
      />
      <path
        d="M12 6.5v11c2.7-1.2 4.5-3.4 4.5-6.2V8.2L12 6.5Z"
        fill="currentColor"
      />
    </>
  ),
  /* a ping and what comes back */
  echo: (
    <>
      <circle cx="6" cy="12" r="2.4" fill="currentColor" />
      <path
        d="M10.5 7.5a6.4 6.4 0 0 1 0 9M14 4.8a10.2 10.2 0 0 1 0 14.4M17.6 2.3a13.7 13.7 0 0 1 0 19.4"
        fill="none"
        stroke="currentColor"
        strokeWidth="2"
        strokeLinecap="round"
      />
    </>
  ),
  /* a bolt that forks */
  chain: (
    <path
      d="M13.5 1.5 5 13h5l-2 9.5L19 10h-5.2l3-6.2-3.3-2.3Zm4.3 12.3 3.7 1-4.3 6.2.6-7.2Z"
      fill="currentColor"
      fillRule="evenodd"
    />
  ),
  /* a star that bursts */
  nova: (
    <>
      <path
        d="M12 1l1.7 7.1L19.8 4.2l-3.9 6.1L23 12l-7.1 1.7 3.9 6.1-6.1-3.9L12 23l-1.7-7.1-6.1 3.9 3.9-6.1L1 12l7.1-1.7-3.9-6.1 6.1 3.9L12 1Z"
        fill="currentColor"
      />
      <circle cx="12" cy="12" r="2.2" fill="var(--panel-bg, #000)" />
    </>
  ),
};

/* the sign of a spell */
export const SpellIcon = ({
  id,
  className = "",
}: {
  id: SpellId;
  className?: string;
}) => (
  <svg
    className={`spell-icon ${className}`.trim()}
    viewBox="0 0 24 24"
    aria-hidden="true"
    focusable="false"
  >
    {SHAPES[id]}
  </svg>
);

/* a drop of mana */
export const ManaIcon = () => (
  <svg
    className="mana-icon"
    viewBox="0 0 24 24"
    aria-hidden="true"
    focusable="false"
  >
    <path
      d="M12 2c3.6 4.6 6.5 8.2 6.5 12.2A6.5 6.5 0 0 1 12 21a6.5 6.5 0 0 1-6.5-6.8C5.5 10.2 8.4 6.6 12 2Z"
      fill="currentColor"
    />
  </svg>
);

export const LockIcon = () => (
  <svg
    className="lock-icon"
    viewBox="0 0 24 24"
    aria-hidden="true"
    focusable="false"
  >
    <path
      d="M7 10V7.5a5 5 0 0 1 10 0V10h1.5v11h-13V10H7Zm2.2 0h5.6V7.5a2.8 2.8 0 0 0-5.6 0V10Z"
      fill="currentColor"
      fillRule="evenodd"
    />
  </svg>
);
