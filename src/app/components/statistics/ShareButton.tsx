import React, { useEffect, useState } from "react";

import { shareText } from "../../../game/share";
import { IDailyResult } from "../../../game/statistics";

import "./ShareButton.scss";

interface IShareButton {
  result: IDailyResult;
}

/* how long "Copied" stays on the button */
const CONFIRM_MS = 2500;

/*
 * Hands the result of a daily challenge to the share sheet of the device, or
 * puts it on the clipboard where there is none. Nothing is sent anywhere.
 */
const ShareButton = ({ result }: IShareButton) => {
  const [state, setState] = useState<"idle" | "copied" | "shared" | "failed">(
    "idle"
  );
  /* decided in the browser, the server knows nothing about the device */
  const [canShare, setCanShare] = useState<boolean>(false);
  const text = shareText(result);

  useEffect(() => setCanShare(typeof navigator.share === "function"), []);

  useEffect(() => {
    if (state !== "copied" && state !== "shared") return;
    const timeout = setTimeout(() => setState("idle"), CONFIRM_MS);
    return () => clearTimeout(timeout);
  }, [state]);

  const share = async () => {
    if (canShare) {
      try {
        await navigator.share({ text });
        setState("shared");
        return;
      } catch (error) {
        /* the sheet was closed without choosing anything */
        if (error instanceof DOMException && error.name === "AbortError") {
          return;
        }
      }
    }
    try {
      await navigator.clipboard.writeText(text);
      setState("copied");
    } catch {
      setState("failed");
    }
  };

  return (
    <div className="share-result">
      <button type="button" className="share-button" onClick={share}>
        {state === "copied" && "Copied"}
        {state === "shared" && "Shared"}
        {(state === "idle" || state === "failed") &&
          (canShare ? "Share result" : "Copy result")}
      </button>
      <span className="share-status" role="status">
        {state === "copied" && "The result is on the clipboard."}
        {state === "failed" && "Could not copy. Select the text instead:"}
      </span>
      {state === "failed" && (
        <textarea
          className="share-text"
          aria-label="Result"
          readOnly
          rows={4}
          value={text}
          onFocus={(e) => e.currentTarget.select()}
        />
      )}
    </div>
  );
};

export default ShareButton;
