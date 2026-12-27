import React from "react";

import { ChartIcon } from "./icons/ChartIcon";
import { GemIcon } from "./icons/GemIcon";

import "./SidebarNavigation.scss";

const SidebarNavigation = () => {
  return (
    <div className="sidebar-navigation" aria-hidden="true">
      <div className="sidebar-item">
        <ChartIcon />
      </div>
      <div className="sidebar-item">
        <GemIcon />
      </div>
    </div>
  );
};

export default SidebarNavigation;
