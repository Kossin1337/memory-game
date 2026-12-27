import React from "react";

import { play, setEnabled, unlock } from "../../sound/engine";
import { SoundIcon } from "./icons/SoundIcon";

import "./MuteButton.scss";

interface IMuteButton {
  sound: boolean;
  onChange: (sound: boolean) => void;
}

const MuteButton = ({ sound, onChange }: IMuteButton) => {
  const toggle = () => {
    onChange(!sound);
    if (sound) return;

    /* sound that comes back says so, right from this click */
    setEnabled(true);
    unlock();
    play("blip");
  };

  return (
    <button
      type="button"
      className="mute-button unstyled-button"
      aria-label="Mute sound"
      aria-pressed={!sound}
      title={sound ? "Sound is on" : "Sound is off"}
      data-sound="none"
      onClick={toggle}
    >
      <SoundIcon on={sound} />
    </button>
  );
};

export default MuteButton;
