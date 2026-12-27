import React, {
  CSSProperties,
  ChangeEvent,
  useEffect,
  useRef,
  useState,
} from "react";

import { IPreferences } from "../../../../game/preferences";
import { createRateLimit } from "../../../sound/cues";
import { play, setEnabled, setVolume, unlock } from "../../../sound/engine";
import { canVibrate, vibrate } from "../../../sound/haptics";

import "./SoundSettings.scss";

interface ISoundSettings {
  settings: IPreferences;
  onChangeSettings: (settings: Partial<IPreferences>) => void;
}

/* milliseconds between two blips while the slider is dragged */
const PREVIEW_EVERY = 140;

const SoundSettings = ({ settings, onChangeSettings }: ISoundSettings) => {
  const { sound, volume, haptics } = settings;
  const percent = Math.round(volume * 100);
  const preview = useRef(createRateLimit(PREVIEW_EVERY));

  /* only a phone that can buzz gets the switch, known on the client */
  const [buzzes, setBuzzes] = useState<boolean>(false);
  useEffect(() => setBuzzes(canVibrate()), []);

  const toggleSound = () => {
    onChangeSettings({ sound: !sound });
    if (sound) return;

    setEnabled(true);
    unlock();
    play("blip");
  };

  /* every step is heard at its own loudness */
  const changeVolume = (event: ChangeEvent<HTMLInputElement>) => {
    const next = Number(event.target.value) / 100;
    onChangeSettings({ volume: next });
    setVolume(next);
    if (preview.current(event.timeStamp)) play("blip");
  };

  const toggleHaptics = () => {
    onChangeSettings({ haptics: !haptics });
    if (!haptics) vibrate([18]);
  };

  return (
    <div className="setting sound-setting">
      <div className="setting-title">Sound</div>
      <div className="sound-controls">
        <button
          type="button"
          className="switch unstyled-button"
          aria-label="Sound"
          aria-pressed={sound}
          data-sound="none"
          onClick={toggleSound}
        >
          {sound ? "On" : "Off"}
        </button>
        <div className={`volume ${sound ? "" : "muted"}`}>
          <input
            type="range"
            min={0}
            max={100}
            step={5}
            value={percent}
            aria-label="Volume"
            aria-valuetext={`${percent}%`}
            disabled={!sound}
            style={{ "--level": `${percent}%` } as CSSProperties}
            onChange={changeVolume}
          />
        </div>
        {buzzes && (
          <button
            type="button"
            className="switch vibration unstyled-button"
            aria-label="Vibration"
            aria-pressed={haptics}
            onClick={toggleHaptics}
          >
            <span>Vibration</span>
            <span>{haptics ? "On" : "Off"}</span>
          </button>
        )}
      </div>
    </div>
  );
};

export default SoundSettings;
