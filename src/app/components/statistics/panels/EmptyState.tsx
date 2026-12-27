import React from "react";

interface IEmptyState {
  title: string;
  children: React.ReactNode;
}

/* three cards, the middle one turned: there is a first game to be played */
const EmptyState = ({ title, children }: IEmptyState) => (
  <div className="statistics-empty">
    <svg viewBox="0 0 120 72" aria-hidden="true">
      <rect
        x="10"
        y="14"
        width="30"
        height="42"
        rx="6"
        transform="rotate(-9 25 35)"
      />
      <rect
        x="80"
        y="14"
        width="30"
        height="42"
        rx="6"
        transform="rotate(9 95 35)"
      />
      <rect className="front" x="43" y="8" width="34" height="48" rx="7" />
      <path
        className="mark"
        d="M54 26a6 6 0 1 1 9 5.2c-1.8 1-3 2-3 4.3M60 42.5v.5"
      />
    </svg>
    <h3>{title}</h3>
    <p>{children}</p>
  </div>
);

export default EmptyState;
