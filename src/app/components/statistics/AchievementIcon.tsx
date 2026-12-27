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
  crown: (
    <>
      <path d="m4.5 17-2-9.5 5.5 4L12 5l4 6.5 5.5-4-2 9.5z" />
      <path d="M5 20.5h14" />
    </>
  ),
  hourglass: (
    <>
      <path d="M6 3h12M6 21h12" />
      <path d="M7.5 3v3.5c0 2.6 4.5 3.4 4.5 5.5s-4.5 2.9-4.5 5.5V21" />
      <path d="M16.5 3v3.5c0 2.6-4.5 3.4-4.5 5.5s4.5 2.9 4.5 5.5V21" />
    </>
  ),
  trophy: (
    <>
      <path d="M7.5 3.5h9v6a4.5 4.5 0 0 1-9 0z" />
      <path d="M7.5 5.5h-4c0 3.2 1.4 5 4.3 5.2M16.5 5.5h4c0 3.2-1.4 5-4.3 5.2" />
      <path d="M12 14v3.5M9.5 17.5h5M8 20.5h8" />
    </>
  ),
  target: (
    <>
      <circle cx="12" cy="12" r="9" />
      <circle cx="12" cy="12" r="5" />
      <circle cx="12" cy="12" r="1" />
    </>
  ),
  mountain: (
    <>
      <path d="m2.5 19.5 6.5-11 4.2 7 2.3-3.5 6 7.5z" />
      <path d="m6.9 12 2.1 1.4 2.2-1.2" />
    </>
  ),
  summit: (
    <>
      <path d="m3 20.5 8-11 8 11z" />
      <path d="M11 9.5V3h5.5L15 5l1.5 2H11" />
    </>
  ),
  hand: (
    <>
      <path d="M8 12.5V6a1.5 1.5 0 0 1 3 0v5" />
      <path d="M11 11V4.5a1.5 1.5 0 0 1 3 0V11" />
      <path d="M14 11V6a1.5 1.5 0 0 1 3 0v6" />
      <path d="M17 12V9.5a1.5 1.5 0 0 1 3 0V15a6.5 6.5 0 0 1-6.5 6.5h-1a6 6 0 0 1-5.1-2.8L4 13.5a1.5 1.5 0 0 1 2.5-1.6L8 14" />
    </>
  ),
  medal: (
    <>
      <circle cx="12" cy="15" r="5.5" />
      <path d="M9 10.4 6 3h4l2 4.5L14 3h4l-3 7.4" />
      <path d="m12 12.5.8 1.7 1.8.2-1.3 1.3.3 1.8-1.6-.9-1.6.9.3-1.8-1.3-1.3 1.8-.2z" />
    </>
  ),
  bag: (
    <>
      <path d="M5 8h14l-1 12.5H6z" />
      <path d="M9 11V6.5a3 3 0 0 1 6 0V11" />
    </>
  ),
  coins: (
    <>
      <circle cx="12" cy="12" r="9" />
      <path d="M12 7c.4 3 2 4.6 5 5-3 .4-4.6 2-5 5-.4-3-2-4.6-5-5 3-.4 4.6-2 5-5z" />
    </>
  ),
  wand: (
    <>
      <path d="M4 20.5 14.5 10M12.5 8l3.5 3.5" />
      <path d="M18 2.5v4M16 4.5h4M8 3.5v3M6.5 5h3M19.5 13v3M18 14.5h3" />
    </>
  ),
  evolve: (
    <>
      <path d="m5.5 15 6.5-6.5 6.5 6.5" />
      <path d="m5.5 20.5 6.5-6.5 6.5 6.5" />
      <path d="M12 2v3.5M10.25 3.75h3.5" />
    </>
  ),
  orb: (
    <>
      <circle cx="12" cy="10.5" r="7.5" />
      <path d="M8.5 9a3.8 3.8 0 0 1 3-2.6" />
      <path d="m9 17.4-1.5 3.1h9L15 17.4" />
    </>
  ),
  book: (
    <>
      <path d="M12 6.5C10 5 7 4.5 3.5 5v13c3.5-.5 6.5 0 8.5 1.5 2-1.5 5-2 8.5-1.5V5C17 4.5 14 5 12 6.5z" />
      <path d="M12 6.5v13" />
    </>
  ),
  people: (
    <>
      <circle cx="8.5" cy="8" r="3" />
      <path d="M2.5 20c0-3.5 2.7-6 6-6s6 2.5 6 6" />
      <path d="M15 5.4a2.75 2.75 0 1 1 1.5 5.1M17 14.3c2.7.5 4.5 2.7 4.5 5.7" />
    </>
  ),
  table: (
    <>
      <circle cx="12" cy="12" r="4.5" />
      <circle cx="12" cy="3.75" r="1.75" />
      <circle cx="20.25" cy="12" r="1.75" />
      <circle cx="12" cy="20.25" r="1.75" />
      <circle cx="3.75" cy="12" r="1.75" />
    </>
  ),
  scales: (
    <>
      <path d="M12 3.5v17M7.5 20.5h9M5 7h14" />
      <path d="m5 7-2.5 6.5a2.6 2.6 0 0 0 5 0zM19 7l-2.5 6.5a2.6 2.6 0 0 0 5 0z" />
    </>
  ),
  compass: (
    <>
      <circle cx="12" cy="12" r="9" />
      <path d="m16 8-2.2 5.8L8 16l2.2-5.8z" />
    </>
  ),
  fish: (
    <>
      <path d="M21.5 12c-2 3.6-4.6 5.2-7.7 5.2S8.3 15.6 6.5 12c1.8-3.6 4.2-5.2 7.3-5.2s5.7 1.6 7.7 5.2z" />
      <path d="M6.5 12 2.5 8v8z" />
      <path d="M17 11v.2" />
    </>
  ),
  clock: (
    <>
      <circle cx="12" cy="12" r="9" />
      <path d="M12 7v5l3.5 2" />
    </>
  ),
  repeat: (
    <>
      <path d="M4 11.5V9.5a3 3 0 0 1 3-3h11.5" />
      <path d="m15.5 3.5 3 3-3 3" />
      <path d="M20 12.5v2a3 3 0 0 1-3 3H5.5" />
      <path d="m8.5 20.5-3-3 3-3" />
    </>
  ),
  globe: (
    <>
      <circle cx="12" cy="12" r="9" />
      <path d="M3 12h18" />
      <path d="M12 3c-3.2 3-3.2 15 0 18M12 3c3.2 3 3.2 15 0 18" />
    </>
  ),
  prism: (
    <>
      <path d="M9.5 5 17 18.5H2z" />
      <path d="m14.2 10.5 7.3-2.5M15.6 13l6.4.3M16.8 15.4l4.7 2.6" />
    </>
  ),
  secret: (
    <>
      <rect x="5" y="3" width="14" height="18" rx="3" />
      <path d="M9.7 9.6a2.3 2.3 0 1 1 3.5 2c-.8.5-1.2.9-1.2 1.9" />
      <path d="M12 16.6v.2" />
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
