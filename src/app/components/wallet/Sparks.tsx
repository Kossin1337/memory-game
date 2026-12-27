import React from "react";

import "./Sparks.scss";

/* the mark of the currency: a four-pointed spark */
export const SparkIcon = ({ className = "" }: { className?: string }) => (
  <svg
    className={`spark-icon ${className}`.trim()}
    viewBox="0 0 24 24"
    aria-hidden="true"
    focusable="false"
  >
    <path
      fill="currentColor"
      d="M12 1c.9 5.6 4.4 9.1 10 10v2c-5.6.9-9.1 4.4-10 10-.9-5.6-4.4-9.1-10-10v-2c5.6-.9 9.1-4.4 10-10Z"
    />
    <circle cx="19.5" cy="4.5" r="1.5" fill="currentColor" />
  </svg>
);

interface ISparks {
  amount: number;
  /* "+" in front, for a reward */
  gain?: boolean;
  className?: string;
}

/* an amount of sparks with its mark, read out as "120 sparks" */
export const Sparks = ({ amount, gain = false, className = "" }: ISparks) => (
  <span className={`sparks ${className}`.trim()}>
    <SparkIcon />
    <span aria-hidden="true">
      {gain ? "+" : ""}
      {amount.toLocaleString("en-US")}
    </span>
    <span className="sparks-label">
      {gain ? "plus " : ""}
      {amount} {amount === 1 ? "spark" : "sparks"}
    </span>
  </span>
);
