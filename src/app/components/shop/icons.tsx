import React from "react";

const Icon = ({
  className,
  children,
}: {
  className: string;
  children: React.ReactNode;
}) => (
  <svg
    className={className}
    viewBox="0 0 24 24"
    fill="none"
    stroke="currentColor"
    strokeWidth="2"
    strokeLinecap="round"
    strokeLinejoin="round"
    aria-hidden="true"
    focusable="false"
  >
    {children}
  </svg>
);

/* not yours yet */
export const LockIcon = () => (
  <Icon className="lock-icon">
    <rect x="5" y="10.5" width="14" height="10.5" rx="2.5" />
    <path d="M8 10.5V8a4 4 0 0 1 8 0v2.5" />
    <path d="M12 14.5v2.5" />
  </Icon>
);

export const CheckIcon = () => (
  <Icon className="check-icon">
    <path d="m5 12.5 4.5 4.5L19 7.5" />
  </Icon>
);

/* a magnifying glass: there is more to see */
export const LookIcon = () => (
  <Icon className="look-icon">
    <circle cx="10.5" cy="10.5" r="6" />
    <path d="M15.2 15.2 20 20" />
  </Icon>
);

export const BackIcon = () => (
  <Icon className="back-icon">
    <path d="M14.5 5 8 12l6.5 7" />
  </Icon>
);

/* two paths that cross: a different deck every game */
export const ShuffleIcon = () => (
  <Icon className="shuffle-icon">
    <path d="M3 7h3.5c3.5 0 5.5 10 9 10H20" />
    <path d="M3 17h3.5c1.3 0 2.4-1.3 3.4-3M13.6 10c.9-1.6 1.9-3 3.4-3h3" />
    <path d="m17.5 4.5 2.5 2.5-2.5 2.5M17.5 14.5 20 17l-2.5 2.5" />
  </Icon>
);
