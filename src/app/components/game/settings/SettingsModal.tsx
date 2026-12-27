import React, { useEffect, useState } from "react";

import { EFFECTS, MODES, THEMES, ThemeId } from "../../../../game/config";
import { IPreferences } from "../../../../game/preferences";
import ModalTemplate from "../../modal/ModalTemplate";
import SoundSettings from "./SoundSettings";

import "./SettingsModal.scss";

interface ISettingsModal {
  isOpen: boolean;
  onClose: () => void;
  settings: IPreferences;
  onChangeSettings: (settings: Partial<IPreferences>) => void;
  onResetStatistics: () => void;
}

const isNeon = (id: ThemeId) => id.startsWith("neon-");

const THEME_GROUPS = [
  { title: "Classic", themes: THEMES.filter((id) => !isNeon(id)) },
  { title: "Neon", themes: THEMES.filter(isNeon) },
];

const SettingsModal = ({
  isOpen,
  onClose,
  settings,
  onChangeSettings,
  onResetStatistics,
}: ISettingsModal) => {
  /* resetting can't be undone, so it takes a second click */
  const [reset, setReset] = useState<"idle" | "confirm" | "done">("idle");

  useEffect(() => {
    if (!isOpen) setReset("idle");
  }, [isOpen]);

  const handleReset = () => {
    if (reset === "confirm") {
      onResetStatistics();
      setReset("done");
    } else {
      setReset("confirm");
    }
  };

  return (
    <ModalTemplate label="Settings" isOpen={isOpen} onClose={onClose}>
      <div className="settings">
        <h2 className="settings-header">Settings</h2>

        <div className="setting">
          <div className="setting-title">Mode</div>
          <div className="mode-selection">
            {MODES.map((id) => (
              <button
                type="button"
                key={id}
                className={`mode unstyled-button ${id}`}
                aria-pressed={id === settings.mode}
                onClick={() => onChangeSettings({ mode: id })}
              >
                {id}
              </button>
            ))}
          </div>
        </div>

        <div className="setting theme-wrapper">
          <div className="setting-title themes-header">Theme</div>
          {THEME_GROUPS.map(({ title, themes }) => (
            <div
              className="theme-selection"
              role="group"
              aria-label={`${title} themes`}
              key={title}
            >
              <span className="theme-group">{title}</span>
              {themes.map((id) => (
                <button
                  type="button"
                  key={id}
                  className={`theme unstyled-button ${id}`}
                  aria-pressed={id === settings.theme}
                  onClick={() => onChangeSettings({ theme: id })}
                >
                  <span className="swatch" aria-hidden="true" />
                  <span className="theme-title">{id.replace("neon-", "")}</span>
                </button>
              ))}
            </div>
          ))}
        </div>

        <div className="setting">
          <div className="setting-title">Effects</div>
          <div className="effect-selection">
            {EFFECTS.map((id) => (
              <button
                type="button"
                key={id}
                className={`effect unstyled-button ${id}`}
                aria-pressed={id === settings.effects}
                onClick={() => onChangeSettings({ effects: id })}
              >
                {id}
              </button>
            ))}
          </div>
        </div>

        <SoundSettings
          settings={settings}
          onChangeSettings={onChangeSettings}
        />

        <button
          type="button"
          className="reset-stats unstyled-button"
          onClick={handleReset}
        >
          {reset === "idle" && "Reset All Statistics"}
          {reset === "confirm" && "Click again to reset"}
          {reset === "done" && "Statistics reset"}
        </button>
        <p className="reset-note">Sparks and what they bought stay.</p>
        {/* enabled once there are accounts */}
        <div className="account-action">
          <button type="button" className="log-out unstyled-button" disabled>
            Logout
          </button>
          <button
            type="button"
            className="delete-account unstyled-button"
            disabled
          >
            Delete Account
          </button>
        </div>
      </div>
    </ModalTemplate>
  );
};

export default SettingsModal;
