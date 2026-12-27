import React from "react";
import Image from "next/image";

import chartGif from "./gifs/chart.gif";
import diamondGif from "./gifs/diamond.gif";

import "./SidebarNavigation.scss";

const SidebarNavigation = () => {
  return (
    <div className="sidebar-navigation" aria-hidden="true">
      {[chartGif, diamondGif].map((gif) => (
        <div className="sidebar-item" key={gif.src}>
          <Image src={gif} width={40} height={40} alt="" unoptimized />
        </div>
      ))}
    </div>
  );
};

export default SidebarNavigation;
