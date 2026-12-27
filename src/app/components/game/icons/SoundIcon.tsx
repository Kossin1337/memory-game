import React from "react";

interface ISoundIcon {
  on: boolean;
}

/* a speaker with waves coming out of it, or crossed out */
export const SoundIcon = ({ on }: ISoundIcon) => {
  return (
    <svg
      viewBox="0 0 20 20"
      fill="currentColor"
      stroke="currentColor"
      strokeWidth="1.7"
      strokeLinecap="round"
      xmlns="http://www.w3.org/2000/svg"
      aria-hidden="true"
    >
      <path
        stroke="none"
        d="M2.2 7.4c0-.5.4-.9.9-.9h2.5l3.9-3.3c.6-.5 1.5-.1 1.5.7v12.2c0 .8-.9 1.2-1.5.7l-3.9-3.3H3.1c-.5 0-.9-.4-.9-.9z"
      />
      {on ? (
        <path
          fill="none"
          d="M13.6 7.3a3.8 3.8 0 010 5.4M15.9 4.9a7.2 7.2 0 010 10.2"
        />
      ) : (
        <path fill="none" d="M13.7 7.7l4.2 4.6M17.9 7.7l-4.2 4.6" />
      )}
    </svg>
  );
};
