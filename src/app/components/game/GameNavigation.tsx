import React, { useState } from "react";

import { IPreferences } from "../../../game/preferences";
import { SettingsIcon } from "./icons/SettingsIcon";
import SettingsModal from "./settings/SettingsModal";

import "./GameNavigation.scss";

interface IGameNavigation {
  settings: IPreferences;
  onChangeSettings: (settings: Partial<IPreferences>) => void;
  onResetStatistics: () => void;
}

const GameNavigation = (props: IGameNavigation) => {
  const [openSettings, setOpenSettings] = useState<boolean>(false);

  return (
    <div className="game-navigation">
      <SettingsModal
        {...props}
        isOpen={openSettings}
        onClose={() => setOpenSettings(false)}
      />
      <h1 className="navigation-header">Match the cards</h1>
      <button
        type="button"
        className="settings-button unstyled-button"
        aria-label="Settings"
        onClick={() => setOpenSettings(true)}
      >
        <SettingsIcon />
      </button>
    </div>
  );
};

export default GameNavigation;
