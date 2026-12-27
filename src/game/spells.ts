/*
 * Spells: what a player can do on the big boards (the ones with spells: true
 * in config.ts) besides turning cards. A spell costs mana, mana comes from
 * finding pairs, and a spell that is cast often evolves: it starts at tier 1
 * and grows to tier 3. This file says what the spells are; the game reducer
 * says what they do.
 */
export const SPELL_IDS = ["glimpse", "ward", "echo", "chain", "nova"] as const;
export type SpellId = (typeof SPELL_IDS)[number];

export type SpellTier = 1 | 2 | 3;

export interface ISpell {
  id: SpellId;
  name: string;
  /* one line for the shop and the tooltip */
  summary: string;
  /* mana to cast it */
  cost: number;
  /* sparks in the shop, 0 for a spell every player starts with */
  price: number;
  /* card: the player picks a face down card to cast it on */
  target: "card" | "none";
  /* what it does at tier 1, 2 and 3 */
  tiers: readonly [string, string, string];
}

export const SPELLS: readonly ISpell[] = [
  {
    id: "glimpse",
    name: "Glimpse",
    summary: "Shows a card and its neighbours for a moment.",
    cost: 30,
    price: 0,
    target: "card",
    tiers: [
      "The card and the four next to it.",
      "The card and all eight around it.",
      "All eight around it and one more up, down, left and right, for longer.",
    ],
  },
  {
    id: "ward",
    name: "Ward",
    summary: "Your next miss does not count.",
    cost: 35,
    price: 0,
    target: "none",
    tiers: [
      "One miss is forgiven: no miss counted, the streak holds.",
      "Two misses are forgiven.",
      "Two misses are forgiven, and the cards of a forgiven miss stay marked.",
    ],
  },
  {
    id: "echo",
    name: "Echo",
    summary: "Tells where the twin of a card hides.",
    cost: 20,
    price: 250,
    target: "card",
    tiers: [
      "The row or the column of the twin lights up.",
      "A block of four cards with the twin in it lights up.",
      "The twin itself lights up.",
    ],
  },
  {
    id: "chain",
    name: "Chain Lightning",
    summary: "Strikes a card and its twin: the pair is found.",
    cost: 50,
    price: 400,
    target: "card",
    tiers: [
      "Finds the pair of the card.",
      "Finds the pair and shows what lies around the twin.",
      "Also jumps on and finds a second pair.",
    ],
  },
  {
    id: "nova",
    name: "Supernova",
    summary: "Every hidden card flashes up at once.",
    cost: 80,
    price: 600,
    target: "none",
    tiers: [
      "A short flash of the whole board.",
      "A longer flash.",
      "A long flash, and the clock waits for it.",
    ],
  },
];

export const getSpell = (id: string): ISpell | undefined =>
  SPELLS.find((spell) => spell.id === id);

/* casts it takes to reach tier 1, 2 and 3 */
export const EVOLVE_AT: readonly [number, number, number] = [0, 5, 15];

const whole = (value: unknown): number =>
  typeof value === "number" && Number.isFinite(value) && value > 0
    ? Math.floor(value)
    : 0;

export const tierOf = (casts: number): SpellTier =>
  whole(casts) >= EVOLVE_AT[2] ? 3 : whole(casts) >= EVOLVE_AT[1] ? 2 : 1;

/* how far a spell is on its way to the next tier, null at the last one */
export const evolution = (
  casts: number
): { tier: SpellTier; value: number; target: number } | null => {
  const tier = tierOf(casts);
  if (tier === 3) return null;
  const from = EVOLVE_AT[tier - 1];
  return { tier, value: whole(casts) - from, target: EVOLVE_AT[tier] - from };
};

export const MANA = {
  max: 100,
  /* what a game starts with: one Glimpse */
  start: 30,
  /* for a pair, and on top for every match in a row before it */
  match: 10,
  streak: 5,
  streakCap: 20,
  /* a miss still teaches something */
  miss: 2,
} as const;

/* mana for a pair found as the nth match in a row */
export const manaForMatch = (streak: number): number =>
  MANA.match +
  Math.min(MANA.streakCap, Math.max(0, whole(streak) - 1) * MANA.streak);

/* how many misses a Ward forgives, by tier */
export const WARD_MISSES: readonly [number, number, number] = [1, 2, 2];

/* milliseconds the cards of a spell stay shown, by tier */
export const GLIMPSE_MS: readonly [number, number, number] = [1400, 1700, 2600];
export const NOVA_MS: readonly [number, number, number] = [1000, 1800, 3000];
/* the cards around the twin that Chain Lightning shows from tier 2 on */
export const CHAIN_SHOW_MS = 1700;
/* how long the cells of an Echo stay lit when no turn ends it first */
export const ECHO_MS = 7000;
