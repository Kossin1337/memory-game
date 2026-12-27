import React from "react";

import { AchievementIcon as IconName } from "../../../game/achievements";

/* drawn for this game on a 24 by 24 grid, in the colour of the text */
const SHAPES: Record<IconName, React.ReactNode> = {
  flag: (
    <>
      <path d="M6 21V3" />
      <path d="M6 4h12l-3 4 3 4H6" />
    </>
  ),
  boards: (
    <>
      <rect x="3" y="3" width="7" height="7" rx="1.5" />
      <rect x="14" y="3" width="7" height="7" rx="1.5" />
      <rect x="3" y="14" width="7" height="7" rx="1.5" />
      <rect x="14" y="14" width="7" height="7" rx="1.5" />
    </>
  ),
  star: (
    <path d="m12 3 2.7 5.8 6.3.8-4.6 4.4 1.2 6.3L12 17.2 6.4 20.3 7.6 14 3 9.6l6.3-.8z" />
  ),
  eye: (
    <>
      <path d="M2 12s3.6-6.5 10-6.5S22 12 22 12s-3.6 6.5-10 6.5S2 12 2 12z" />
      <circle cx="12" cy="12" r="2.75" />
    </>
  ),
  clover: (
    <>
      <circle cx="8.5" cy="8" r="3.5" />
      <circle cx="15.5" cy="8" r="3.5" />
      <circle cx="8.5" cy="14.5" r="3.5" />
      <circle cx="15.5" cy="14.5" r="3.5" />
      <path d="M12 12c0 4 1 7 4 9.5" />
    </>
  ),
  bolt: <path d="M13.5 2 5 13.5h6L10.5 22 19 10.5h-6z" />,
  flame: (
    <>
      <path d="M12 2.5c.5 3.5 5.5 5.5 5.5 11.5a5.5 5.5 0 0 1-11 0c0-2.5 1.5-4 2.5-6 .5 1.5 1.5 2.5 2.5 3 .5-3-.5-5.5.5-8.5z" />
      <path d="M12 21.5a2.5 2.5 0 0 0 2.5-2.5c0-1.5-1.5-2.5-2.5-4-1 1.5-2.5 2.5-2.5 4a2.5 2.5 0 0 0 2.5 2.5z" />
    </>
  ),
  cards: (
    <>
      <rect
        x="3.5"
        y="6"
        width="10"
        height="14"
        rx="2"
        transform="rotate(-10 8.5 13)"
      />
      <rect
        x="10.5"
        y="4"
        width="10"
        height="14"
        rx="2"
        transform="rotate(10 15.5 11)"
      />
    </>
  ),
  calendar: (
    <>
      <rect x="3.5" y="5" width="17" height="15.5" rx="2.5" />
      <path d="M3.5 10h17M8 3v4M16 3v4" />
      <path d="m8.5 15 2.5 2.5 4.5-4.5" />
    </>
  ),
  decks: (
    <>
      <path d="m12 3 9 4.5-9 4.5-9-4.5z" />
      <path d="m3 12 9 4.5 9-4.5" />
      <path d="m3 16.5 9 4.5 9-4.5" />
    </>
  ),
  sun: (
    <>
      <circle cx="12" cy="12" r="4" />
      <path d="M12 2v3M12 19v3M2 12h3M19 12h3M4.9 4.9 7 7M17 17l2.1 2.1M19.1 4.9 17 7M7 17l-2.1 2.1" />
    </>
  ),
  turn: (
    <>
      <path d="M7 21V9.5a5 5 0 0 1 10 0V15" />
      <path d="m13 11.5 4 4 4-4" />
    </>
  ),
};

interface IAchievementIcon {
  name: IconName;
  className?: string;
}

export const AchievementIcon = ({ name, className = "" }: IAchievementIcon) => (
  <svg
    className={`achievement-icon ${className}`}
    viewBox="0 0 24 24"
    fill="none"
    stroke="currentColor"
    strokeWidth="1.75"
    strokeLinecap="round"
    strokeLinejoin="round"
    aria-hidden="true"
  >
    {SHAPES[name]}
  </svg>
);
