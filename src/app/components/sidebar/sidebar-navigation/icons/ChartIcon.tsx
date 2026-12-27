import React from "react";

/* a line that keeps climbing, drawn here and animated in SidebarNavigation.scss */
export const ChartIcon = () => {
  return (
    <svg
      className="chart-icon"
      aria-hidden="true"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.8"
      strokeLinecap="round"
      strokeLinejoin="round"
      viewBox="0 0 40 40"
      xmlns="http://www.w3.org/2000/svg"
    >
      <path d="M7 6v27h27" />
      <path className="chart-line" pathLength={1} d="M7 26l8-6 7 4 10-13" />
      <path className="chart-arrow" d="M26.5 10.5l5.5.5-.6 5.5" />
      <circle className="chart-dot" cx="15" cy="20" r="2.2" />
      <circle className="chart-dot" cx="22" cy="24" r="2.2" />
    </svg>
  );
};
