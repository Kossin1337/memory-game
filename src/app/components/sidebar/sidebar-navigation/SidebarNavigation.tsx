import React, { useState } from "react";

import { openShop } from "../../shop/openShop";
import StatisticsDialog from "../../statistics/StatisticsDialog";

import { ChartIcon } from "./icons/ChartIcon";
import { GemIcon } from "./icons/GemIcon";

import "./SidebarNavigation.scss";

/* the two ways out of the sidebar: how it went so far, and what sparks buy */
const SidebarNavigation = () => {
  const [openStatistics, setOpenStatistics] = useState<boolean>(false);

  return (
    <nav className="sidebar-navigation" aria-label="Statistics and shop">
      <button
        type="button"
        className="sidebar-item unstyled-button"
        aria-label="Statistics"
        aria-haspopup="dialog"
        onClick={() => setOpenStatistics(true)}
      >
        <ChartIcon />
      </button>
      <button
        type="button"
        className="sidebar-item unstyled-button"
        aria-label="Shop"
        aria-haspopup="dialog"
        onClick={() => openShop()}
      >
        <GemIcon />
      </button>
      <StatisticsDialog
        isOpen={openStatistics}
        onClose={() => setOpenStatistics(false)}
      />
    </nav>
  );
};

export default SidebarNavigation;
