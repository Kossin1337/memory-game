import React from "react";

import {
  AchievementIcon as IconName,
  Rarity,
} from "../../../game/achievements";

import { AchievementIcon } from "./AchievementIcon";

import "./AwardBadge.scss";

interface IAwardBadge {
  icon: IconName;
  rarity: Rarity;
  /* a locked one is drawn faint */
  locked?: boolean;
}

/*
 * The icon of an achievement in the frame of its rarity. The frame has a
 * shape of its own for every rarity (circle, square, hexagon, seal), so that
 * telling them apart does not take colour.
 */
export const AwardBadge = ({ icon, rarity, locked = false }: IAwardBadge) => (
  <span className={`award-badge ${rarity} ${locked ? "locked" : ""}`.trim()}>
    <AchievementIcon name={icon} />
  </span>
);
