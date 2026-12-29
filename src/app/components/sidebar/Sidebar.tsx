import React, { useEffect, useRef, useState } from "react";

import SidebarNavigation from "./sidebar-navigation/SidebarNavigation";
import Difficulty from "./difficulty/Difficulty";
import CardDecks from "./decks/CardDecks";
import Statistics from "./statistics/Statistics";
import Players, { IPlayers } from "./players/Players";
import Daily from "./daily/Daily";
import SidebarSection from "./SidebarSection";
import { MenuIcon } from "./icons/MenuIcon";

import BottomMenu from "./bottom-menu/ProfileMenu";

import { motion } from "framer-motion";
import { sidebarVariant } from "../../motion";

import { DeckId, DifficultyId } from "../../../game/config";
import { Statistics as IStatisticsData } from "../../../game/statistics";

import "./Sidebar.scss";

/* keep in sync with the media query in Sidebar.scss */
const COMPACT_QUERY = "(max-width: 899px), (max-height: 499px)";

const FOCUSABLE = "button:not(:disabled), a[href], input, select, textarea";

interface ISidebar {
  difficultyId: DifficultyId;
  deckId: DeckId;
  statistics: IStatisticsData;
  onSelectDifficulty: (id: DifficultyId) => void;
  onSelectDeck: (id: DeckId) => void;
  shuffleDecks: boolean;
  onShuffleDecks: (on: boolean) => void;
  players: IPlayers;
  /* a new number closes the drawer */
  closeSignal: number;
}

const Sidebar = ({
  difficultyId,
  deckId,
  statistics,
  onSelectDifficulty,
  onSelectDeck,
  shuffleDecks,
  onShuffleDecks,
  players,
  closeSignal,
}: ISidebar) => {
  /* only the compact layout has a button that can open the drawer */
  const [open, setOpen] = useState<boolean>(false);
  const button = useRef<HTMLButtonElement>(null);
  const drawer = useRef<HTMLElement>(null);

  useEffect(() => {
    if (!open) return;

    const toggle = button.current;
    drawer.current?.querySelector<HTMLElement>(FOCUSABLE)?.focus();

    const handleKey = (e: KeyboardEvent) => {
      /* a dialog opened from the drawer handles its own keys */
      if (document.querySelector(".modal-backdrop")) return;

      if (e.key === "Escape") setOpen(false);
      if (e.key !== "Tab" || !toggle || !drawer.current) return;

      /* keep focus on the button and the drawer while it is open */
      const items = [
        toggle,
        ...Array.from(drawer.current.querySelectorAll<HTMLElement>(FOCUSABLE)),
      ];
      const index = items.indexOf(document.activeElement as HTMLElement);
      const step = e.shiftKey ? -1 : 1;

      e.preventDefault();
      items[
        index < 0 ? 0 : (index + step + items.length) % items.length
      ].focus();
    };

    const compact = window.matchMedia(COMPACT_QUERY);
    const handleResize = () => {
      if (!compact.matches) setOpen(false);
    };

    document.addEventListener("keydown", handleKey);
    compact.addEventListener("change", handleResize);

    return () => {
      document.removeEventListener("keydown", handleKey);
      compact.removeEventListener("change", handleResize);
      toggle?.focus();
    };
  }, [open]);

  useEffect(() => setOpen(false), [closeSignal]);

  const selectDifficulty = (id: DifficultyId) => {
    setOpen(false);
    onSelectDifficulty(id);
  };

  const selectDeck = (id: DeckId) => {
    setOpen(false);
    onSelectDeck(id);
  };

  return (
    <>
      <button
        ref={button}
        type="button"
        className="menu-button"
        aria-label="Menu"
        aria-controls="sidebar"
        aria-expanded={open}
        onClick={() => setOpen((value) => !value)}
      >
        <MenuIcon open={open} />
      </button>
      {open && (
        <div
          className="sidebar-backdrop"
          aria-hidden="true"
          onClick={() => setOpen(false)}
        />
      )}
      <aside
        ref={drawer}
        id="sidebar"
        className={`sidebar ${open ? "is-open" : ""}`}
      >
        <motion.div
          initial="hidden"
          animate="visible"
          variants={sidebarVariant}
          className="sidebar-inner"
        >
          <SidebarNavigation />
          <div className="content">
            <Daily onPlay={() => setOpen(false)} />
            <div className="toggle-options">
              <SidebarSection
                title="DIFFICULTY"
                className="diffuculty-box"
                defaultOpen
              >
                <Difficulty
                  selected={difficultyId}
                  onSelect={selectDifficulty}
                />
              </SidebarSection>
              <SidebarSection title="PLAYERS">
                <Players {...players} />
              </SidebarSection>
              <SidebarSection title="DECKS">
                <CardDecks
                  selected={deckId}
                  onSelect={selectDeck}
                  shuffle={shuffleDecks}
                  onShuffle={onShuffleDecks}
                />
              </SidebarSection>
              <SidebarSection title="STATISTICS">
                <Statistics statistics={statistics} />
              </SidebarSection>
            </div>
          </div>

          <BottomMenu />
        </motion.div>
      </aside>
    </>
  );
};

export default Sidebar;
