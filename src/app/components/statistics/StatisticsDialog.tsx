import React, { KeyboardEvent, useRef, useState } from "react";

import { totalGames } from "../../../game/statistics";
import ModalTemplate from "../modal/ModalTemplate";

import Achievements from "./panels/Achievements";
import History from "./panels/History";
import Overview from "./panels/Overview";
import Records from "./panels/Records";
import { useStatisticsContext } from "./StatisticsContext";

import "./StatisticsDialog.scss";

const TABS = [
  { id: "overview", title: "Overview", Panel: Overview },
  { id: "records", title: "Records", Panel: Records },
  { id: "history", title: "History", Panel: History },
  { id: "achievements", title: "Awards", Panel: Achievements },
] as const;

type TabId = (typeof TABS)[number]["id"];

interface IStatisticsDialog {
  isOpen: boolean;
  onClose: () => void;
}

const StatisticsDialog = ({ isOpen, onClose }: IStatisticsDialog) => {
  const { statistics, today } = useStatisticsContext();
  const [selected, setSelected] = useState<TabId>("overview");
  const tabs = useRef<HTMLDivElement>(null);

  const { Panel } = TABS.find(({ id }) => id === selected) ?? TABS[0];

  /* arrows move between the tabs, Tab goes on to the panel */
  const handleKey = (e: KeyboardEvent) => {
    const index = TABS.findIndex(({ id }) => id === selected);
    const next =
      e.key === "ArrowRight"
        ? index + 1
        : e.key === "ArrowLeft"
          ? index - 1
          : e.key === "Home"
            ? 0
            : e.key === "End"
              ? TABS.length - 1
              : null;
    if (next === null) return;

    e.preventDefault();
    const { id } = TABS[(next + TABS.length) % TABS.length];
    setSelected(id);
    tabs.current?.querySelector<HTMLElement>(`#statistics-tab-${id}`)?.focus();
  };

  return (
    <ModalTemplate label="Statistics" isOpen={isOpen} onClose={onClose}>
      <div className="statistics-dialog">
        <h2 className="statistics-header">Statistics</h2>
        <div
          ref={tabs}
          className="statistics-tabs"
          role="tablist"
          aria-label="Statistics"
          onKeyDown={handleKey}
        >
          {TABS.map(({ id, title }) => (
            <button
              type="button"
              key={id}
              id={`statistics-tab-${id}`}
              className="statistics-tab unstyled-button"
              role="tab"
              aria-selected={id === selected}
              aria-controls="statistics-panel"
              tabIndex={id === selected ? 0 : -1}
              onClick={() => setSelected(id)}
            >
              {title}
            </button>
          ))}
        </div>
        <div
          id="statistics-panel"
          className="statistics-panel"
          role="tabpanel"
          aria-labelledby={`statistics-tab-${selected}`}
        >
          <Panel
            statistics={statistics}
            today={today}
            empty={totalGames(statistics) === 0}
          />
        </div>
      </div>
    </ModalTemplate>
  );
};

export default StatisticsDialog;
