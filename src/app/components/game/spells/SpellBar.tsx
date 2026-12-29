import React, { useEffect, useRef, useState } from "react";

import { refusal } from "../../../../game/casting";
import { MANA, SPELLS, SpellId, evolution } from "../../../../game/spells";
import { readStorage, writeStorage } from "../../../../game/storage";
import { IEvolved } from "../../../../hooks/useSpellGrowth";
import { useGameEvents } from "../../../../hooks/useGameEvents";
import { useMemoryGame } from "../../../../hooks/useMemoryGame";
import { useSpellTiers } from "../../../../hooks/useSpellTiers";
import { play } from "../../../sound/engine";

import { LockIcon, ManaIcon, SpellIcon } from "./SpellIcon";
import {
  NUMERALS,
  REFUSALS,
  echoLine,
  eventText,
  shortName,
} from "./spellText";

import "./SpellBar.scss";

/* the first time on a board with spells a line explains them */
export const HINT_KEY = "memory-game:spell-hint";
/* how long the status line keeps what has just happened */
const STATUS_MS = 4500;

interface ISpellBar {
  game: ReturnType<typeof useMemoryGame>;
  /* in a room: the seat this tab plays */
  seat?: number;
  /* the spell that waits for a card to be cast on */
  armed: SpellId | null;
  onArm: (spell: SpellId | null) => void;
  /* the board is turned on its side, see Grid */
  transposed: boolean;
  /* a spell that has just grown */
  evolved: IEvolved | null;
}

const isTyping = (element: Element | null) =>
  !!element?.closest(
    "input, textarea, select, [contenteditable], .modal-backdrop"
  );

/*
 * Mana and the spells of the player whose turn it is, on a board with spells.
 * A spell for a card is armed first and cast with the next press on a card,
 * the others are cast at once. Number keys do the same as the buttons.
 */
const SpellBar = ({
  game,
  seat,
  armed,
  onArm,
  transposed,
  evolved,
}: ISpellBar) => {
  const { spells, cast } = game;
  const { owns, tierOf, casts } = useSpellTiers();
  const [status, setStatus] = useState<{ text: string; key: number } | null>(
    null
  );
  const [hint, setHint] = useState(false);

  const say = (text: string) =>
    setStatus((last) => ({ text, key: (last?.key ?? 0) + 1 }));

  useEffect(() => {
    setHint(readStorage(HINT_KEY) !== true);
  }, []);
  const dismiss = () => {
    setHint(false);
    writeStorage(HINT_KEY, true);
  };

  useEffect(() => {
    if (!status) return;
    const timeout = setTimeout(() => setStatus(null), STATUS_MS);
    return () => clearTimeout(timeout);
  }, [status]);

  /* what the last game said is not said about the next one */
  const { gameId } = game;
  useEffect(() => setStatus(null), [gameId]);

  /* what spells and wards do is said in words too */
  const shared = game.players.length > 1;
  useGameEvents(game, (event, state) => {
    const text = eventText(event, state.spells, transposed);
    if (!text) return;
    const other =
      shared &&
      (event.type === "cast" || event.type === "forgiven") &&
      seat !== undefined &&
      event.player !== seat;
    say(other ? `${state.players[event.player]?.name}: ${text}` : text);
  });

  /* a board that turns while Echo's cards are lit: its line has turned too */
  const turned = useRef(transposed);
  useEffect(() => {
    if (turned.current === transposed) return;
    turned.current = transposed;
    const line = echoLine(spells, transposed);
    if (line) say(line);
  }, [transposed, spells]);

  const grown = evolved?.key;
  useEffect(() => {
    if (!evolved) return;
    const name = SPELLS.find(({ id }) => id === evolved.spell)?.name;
    say(`${name} evolved to tier ${NUMERALS[evolved.tier]}.`);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [grown]);

  /* the seat whose mana and wards these are */
  const mine = seat ?? game.current;
  const mana = spells?.mana[mine] ?? 0;
  const wards = spells?.wards[mine] ?? 0;

  /* a drop that lands in the meter makes it flash */
  const before = useRef(mana);
  const [gained, setGained] = useState(0);
  useEffect(() => {
    if (mana > before.current) setGained((count) => count + 1);
    before.current = mana;
  }, [mana]);

  const press = (id: SpellId) => {
    const spell = SPELLS.find((other) => other.id === id);
    if (!spell) return;
    if (!owns(id)) {
      say(`${spell.name} is locked. It is sold in the shop.`);
      window.dispatchEvent(
        new CustomEvent("memory-game:open-shop", { detail: `spell:${id}` })
      );
      return;
    }
    const reason = refusal(game, id, seat);
    if (reason) {
      play("nomana");
      onArm(null);
      say(`${spell.name}: ${REFUSALS[reason].toLowerCase()}.`);
      return;
    }
    if (hint) dismiss();
    play("click");
    if (spell.target === "none") {
      onArm(null);
      cast(id);
    } else {
      onArm(armed === id ? null : id);
    }
  };
  const pressed = useRef(press);
  pressed.current = press;

  /* a spell that can no longer be cast does not stay armed */
  const stale = armed !== null && refusal(game, armed, seat) !== null;
  useEffect(() => {
    if (stale) onArm(null);
  }, [stale, onArm]);

  useEffect(() => {
    const handleKey = (event: KeyboardEvent) => {
      if (event.altKey || event.ctrlKey || event.metaKey) return;
      if (isTyping(document.activeElement)) return;

      if (event.key === "Escape" && armed !== null) {
        onArm(null);
        return;
      }
      /* 1 to 5, while the board or the bar has the focus */
      const index = Number(event.key) - 1;
      const active = document.activeElement;
      const here =
        !active ||
        active === document.body ||
        !!active.closest(".grid-wrapper, .spell-bar");
      if (here && Number.isInteger(index) && SPELLS[index]) {
        event.preventDefault();
        pressed.current(SPELLS[index].id);
      }
    };
    /* a press that is not on a card or a spell puts the spell down */
    const handleDown = (event: PointerEvent) => {
      const target = event.target instanceof Element ? event.target : null;
      if (armed !== null && !target?.closest(".card, .spell-bar")) onArm(null);
    };

    document.addEventListener("keydown", handleKey);
    document.addEventListener("pointerdown", handleDown);
    return () => {
      document.removeEventListener("keydown", handleKey);
      document.removeEventListener("pointerdown", handleDown);
    };
  }, [armed, onArm]);

  if (!spells) return null;

  const aiming = SPELLS.find(({ id }) => id === armed);
  const line = aiming ? `${aiming.name}: pick a card` : (status?.text ?? "");

  return (
    <section
      className={`spell-bar ${armed ? "armed" : ""}`}
      aria-label="Spells"
    >
      {hint && (
        <p className="spell-hint">
          <span>
            Pairs fill your mana. Spells cost mana, and a spell you cast often
            evolves.
          </span>
          <button
            type="button"
            className="spell-hint-close unstyled-button"
            onClick={dismiss}
          >
            Got it
          </button>
        </p>
      )}
      <div className="mana">
        <ManaIcon />
        <div
          className="mana-meter"
          role="meter"
          aria-label={wards > 0 ? "Mana, a ward is up" : "Mana"}
          aria-valuemin={0}
          aria-valuemax={MANA.max}
          aria-valuenow={mana}
          aria-valuetext={`${mana} of ${MANA.max} mana`}
        >
          <span
            className="mana-fill"
            style={{ width: `${(mana / MANA.max) * 100}%` }}
          />
          {gained > 0 && <span className="mana-flash" key={gained} />}
          <span className="mana-text" aria-hidden="true">
            {line || `${mana} mana`}
          </span>
        </div>
        <span className="mana-number" aria-hidden="true">
          {mana}
        </span>
      </div>
      {/* said when it changes, without taking the focus from the board */}
      <p className="spell-status" role="status" aria-live="polite">
        {line && (
          <span key={aiming ? `aim-${aiming.id}` : status?.key}>{line}</span>
        )}
      </p>
      <ul className="spell-list">
        {SPELLS.map((spell, index) => {
          const { id, name, cost, summary, tiers } = spell;
          if (!owns(id)) {
            return (
              <li key={id} className="spell-slot locked">
                <button
                  type="button"
                  className="spell locked unstyled-button"
                  data-spell={id}
                  data-sound="none"
                  aria-label={`${name}, locked. Open the shop`}
                  title={`${name}: locked. ${summary}`}
                  onClick={() => press(id)}
                >
                  <SpellIcon id={id} />
                  <LockIcon />
                </button>
              </li>
            );
          }

          const tier = tierOf(id);
          const reason = refusal(game, id, seat);
          const next = evolution(casts[id] ?? 0);
          const why = reason ? `${REFUSALS[reason]}. ` : "";
          return (
            <li key={id} className="spell-slot">
              <button
                type="button"
                className={`spell unstyled-button tier-${tier} ${
                  reason ? "refused" : ""
                } ${armed === id ? "on" : ""}`}
                data-spell={id}
                data-tier={tier}
                data-refused={reason ?? undefined}
                data-sound="none"
                aria-disabled={reason !== null}
                aria-pressed={
                  spell.target === "card" ? armed === id : undefined
                }
                aria-keyshortcuts={String(index + 1)}
                aria-label={`${name}, tier ${NUMERALS[tier]}, ${cost} mana. ${why}${
                  tiers[tier - 1]
                }`}
                title={`${name} ${NUMERALS[tier]} (${index + 1}): ${why}${
                  tiers[tier - 1]
                }`}
                onClick={() => press(id)}
              >
                <SpellIcon id={id} />
                <span className="spell-name">{shortName(name)}</span>
                <span className="spell-cost">
                  <ManaIcon />
                  {cost}
                </span>
                <span className="spell-tier" aria-hidden="true">
                  {NUMERALS[tier]}
                </span>
                {next && (
                  <span
                    className="spell-growth"
                    style={{ width: `${(next.value / next.target) * 100}%` }}
                  />
                )}
              </button>
            </li>
          );
        })}
      </ul>
    </section>
  );
};

export default SpellBar;
