import React, { useState } from "react";

import SidebarNavigation from "./sidebar-navigation/SidebarNavigation";
import Difficulty from "./difficulty/Difficulty";
import CardDecks from "./decks/CardDecks";
import Statistics from "./statistics/Statistics";
import SidebarSection from "./SidebarSection";

import BottomMenu from "./bottom-menu/ProfileMenu";

import { motion } from "framer-motion";
import { sidebarVariant } from "../../motion";

import { DeckId, DifficultyId } from "../../../game/config";
import { Statistics as IStatisticsData } from "../../../game/statistics";

import "./Sidebar.scss";

interface ISidebar {
  difficultyId: DifficultyId;
  deckId: DeckId;
  statistics: IStatisticsData;
  onSelectDifficulty: (id: DifficultyId) => void;
  onSelectDeck: (id: DeckId) => void;
}

const Sidebar = ({
  difficultyId,
  deckId,
  statistics,
  onSelectDifficulty,
  onSelectDeck,
}: ISidebar) => {
  return (
    <motion.aside
      initial="hidden"
      animate="visible"
      variants={sidebarVariant}
      className="sidebar"
    >
      <SidebarNavigation />
      <div className="content">
        <div className="toggle-options">
          <SidebarSection
            title="DIFFICULTY"
            className="diffuculty-box"
            defaultOpen
          >
            <Difficulty selected={difficultyId} onSelect={onSelectDifficulty} />
          </SidebarSection>
          <SidebarSection title="DECKS">
            <CardDecks selected={deckId} onSelect={onSelectDeck} />
          </SidebarSection>
          <SidebarSection title="STATISTICS">
            <Statistics statistics={statistics} />
          </SidebarSection>
        </div>
      </div>

      <BottomMenu />
    </motion.aside>
  );
};

export default Sidebar;
