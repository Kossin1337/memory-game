import React, { useEffect, useState } from "react";

import { THEMES, ThemeId } from "../../../../game/config";
import ModalTemplate from "../../modal/ModalTemplate";

import "./SettingsModal.scss";

interface ISettingsModal {
  isOpen: boolean;
  onClose: () => void;
  theme: ThemeId;
  onSelectTheme: (theme: ThemeId) => void;
  onResetStatistics: () => void;
}

const SettingsModal = ({
  isOpen,
  onClose,
  theme,
  onSelectTheme,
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
        <span className="settings-header">Settings</span>
        <div className="theme-wrapper">
          <div className="themes-header">Change Theme</div>
          <div className="theme-selection">
            {THEMES.map((id) => (
              <button
                type="button"
                key={id}
                className={`theme unstyled-button ${id}`}
                aria-pressed={id === theme}
                onClick={() => onSelectTheme(id)}
              >
                <span className="theme-title">{id}</span>
              </button>
            ))}
          </div>
        </div>
        <button
          type="button"
          className="reset-stats unstyled-button"
          onClick={handleReset}
        >
          {reset === "idle" && "Reset All Statistics"}
          {reset === "confirm" && "Click again to reset"}
          {reset === "done" && "Statistics reset"}
        </button>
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
