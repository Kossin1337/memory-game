import React from "react";

import "./Stars.scss";

interface IStars {
  count: number;
  /* the stars pop in one after the other */
  animated?: boolean;
}

const STAR =
  "m12 2.6 2.85 6.05 6.55.85-4.8 4.6 1.25 6.6L12 17.5l-5.85 3.2 1.25-6.6-4.8-4.6 6.55-.85z";

export const Stars = ({ count, animated = false }: IStars) => (
  <span
    className={`stars ${animated ? "animated" : ""}`}
    role="img"
    aria-label={`${count} of 3 stars`}
  >
    {[1, 2, 3].map((star) => (
      <svg
        key={star}
        className={star <= count ? "star earned" : "star"}
        viewBox="0 0 24 24"
        aria-hidden="true"
      >
        <path d={STAR} />
      </svg>
    ))}
  </span>
);
