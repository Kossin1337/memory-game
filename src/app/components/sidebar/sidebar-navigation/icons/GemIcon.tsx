import React from "react";

/* a cut stone that catches the light, animated in SidebarNavigation.scss */
export const GemIcon = () => {
  return (
    <svg
      className="gem-icon"
      aria-hidden="true"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.8"
      strokeLinecap="round"
      strokeLinejoin="round"
      viewBox="0 0 40 40"
      xmlns="http://www.w3.org/2000/svg"
    >
      <g className="gem-stone">
        <path d="M12 9h16l7 8-15 17L5 17z" />
        <path
          className="gem-facets"
          d="M5 17h30M12 9l3 8 5 17 5-17 3-8M20 9l-5 8M20 9l5 8"
        />
      </g>
      <path
        className="gem-glint gem-glint-one"
        d="M8 3.5l1 2.5 2.5 1-2.5 1-1 2.5-1-2.5-2.5-1 2.5-1z"
      />
      <path
        className="gem-glint gem-glint-two"
        d="M33 5l.8 2 2 .8-2 .8-.8 2-.8-2-2-.8 2-.8z"
      />
    </svg>
  );
};
