import React from "react";

/* one sign for every spell, the same in the shop and in the spell bar */
export { SpellIcon } from "../../wallet/SpellIcon";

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
