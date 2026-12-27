import React from "react";

import { getSpell } from "../../../../game/spells";
import { IEvolved } from "../../../../hooks/useSpellGrowth";

import { SpellIcon } from "./SpellIcon";
import { NUMERALS } from "./spellText";

import "./SpellEvolved.scss";

/*
 * A spell has reached its next tier: thrown over the board for a moment, like
 * the turn banner. It takes no clicks, and the spell bar says the same.
 */
const SpellEvolved = ({ evolved }: { evolved: IEvolved }) => {
  const spell = getSpell(evolved.spell);
  if (!spell) return null;

  return (
    <span className="spell-evolved" key={evolved.key} aria-hidden="true">
      <SpellIcon id={spell.id} />
      <span className="evolved-title">
        {spell.name} evolved to {NUMERALS[evolved.tier]}
      </span>
      <span className="evolved-text">{spell.tiers[evolved.tier - 1]}</span>
    </span>
  );
};

export default SpellEvolved;
