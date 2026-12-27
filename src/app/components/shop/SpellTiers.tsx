import React from "react";

import { EVOLVE_AT, ISpell, evolution, tierOf } from "../../../game/spells";

const NUMERALS = ["I", "II", "III"] as const;

interface ISpellTiers {
  spell: ISpell;
  /* how often the player has cast it */
  casts: number;
  /* a spell that is not owned has no tier yet */
  owned: boolean;
}

/* what a spell does at each tier, and how far it is on its way to the next */
const SpellTiers = ({ spell, casts, owned }: ISpellTiers) => {
  const tier = tierOf(casts);
  const next = evolution(casts);

  return (
    <div className="spell-tiers">
      <ol className="tier-list">
        {spell.tiers.map((text, index) => (
          <li
            key={NUMERALS[index]}
            className={`tier ${owned && tier === index + 1 ? "now" : ""} ${
              owned && tier > index + 1 ? "passed" : ""
            }`}
          >
            <span className="tier-number" aria-hidden="true">
              {NUMERALS[index]}
            </span>
            <span className="tier-text">
              <span className="tier-label">
                Tier {index + 1}
                {owned && tier === index + 1 ? ", yours now" : ""}
                {": "}
              </span>
              {text}
              {index > 0 && (
                <span className="tier-at">
                  {" "}
                  After {EVOLVE_AT[index]} casts.
                </span>
              )}
            </span>
          </li>
        ))}
      </ol>
      {owned &&
        (next ? (
          <div className="tier-progress">
            <span className="tier-progress-text">
              {next.value} of {next.target} casts to tier {next.tier + 1}
            </span>
            <span className="tier-track" aria-hidden="true">
              <span
                className="tier-bar"
                style={{ width: `${(next.value / next.target) * 100}%` }}
              />
            </span>
          </div>
        ) : (
          <div className="tier-progress done">
            <span className="tier-progress-text">Fully evolved</span>
          </div>
        ))}
    </div>
  );
};

export default SpellTiers;
