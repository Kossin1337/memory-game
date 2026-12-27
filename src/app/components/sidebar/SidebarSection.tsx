import React, { useState } from "react";

import { UpArrow } from "./icons/UpArrow";
import { DownArrow } from "./icons/DownArrow";

interface ISidebarSection {
  title: string;
  className?: string;
  defaultOpen?: boolean;
  children: React.ReactNode;
}

const SidebarSection = ({
  title,
  className = "",
  defaultOpen = false,
  children,
}: ISidebarSection) => {
  const [open, setOpen] = useState<boolean>(defaultOpen);
  const Arrow = open ? UpArrow : DownArrow;

  return (
    <div className={`${className} option ${open ? "open" : "closed"}`}>
      <button
        type="button"
        className="nav-header unstyled-button"
        aria-expanded={open}
        onClick={() => setOpen((value) => !value)}
      >
        <Arrow />
        <span className="option-text">{title}</span>
        <Arrow />
      </button>
      {open && children}
    </div>
  );
};

export default SidebarSection;
