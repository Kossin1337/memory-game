import React, { useState } from "react";

import { IPreferences } from "../../../game/preferences";
import { SettingsIcon } from "./icons/SettingsIcon";
import MuteButton from "./MuteButton";
import SettingsModal from "./settings/SettingsModal";
import BalanceChip from "../shop/BalanceChip";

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
      <BalanceChip />
      <MuteButton
        sound={props.settings.sound}
        onChange={(sound) => props.onChangeSettings({ sound })}
      />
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
