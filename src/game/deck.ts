import {
  DeckId,
  DifficultyId,
  dealImages,
  getDifficulty,
  pairsFor,
} from "./config";

export interface ICard {
  id: string;
  src: string;
  matched: boolean;
}

/*
 * The same numbers for the same seed, on every device: a board dealt from a
 * seed (the daily challenge, a multiplayer room) is the same for everyone.
 */
export const seededRandom = (seed: string): (() => number) => {
  /* FNV-1a turns the text into a number, mulberry32 walks on from there */
  let state = 2166136261;
  for (let i = 0; i < seed.length; i++) {
    state = Math.imul(state ^ seed.charCodeAt(i), 16777619);
  }

  return () => {
    state = (state + 0x6d2b79f5) | 0;
    let mixed = Math.imul(state ^ (state >>> 15), 1 | state);
    mixed = (mixed + Math.imul(mixed ^ (mixed >>> 7), 61 | mixed)) ^ mixed;
    return ((mixed ^ (mixed >>> 14)) >>> 0) / 4294967296;
  };
};

/* Fisher-Yates: every order is equally likely */
export const shuffle = <T>(
  items: readonly T[],
  random: () => number = Math.random
): T[] => {
  const result = [...items];
  for (let i = result.length - 1; i > 0; i--) {
    const j = Math.floor(random() * (i + 1));
    [result[i], result[j]] = [result[j], result[i]];
  }
  return result;
};

export const createCards = (
  images: readonly string[],
  pairs: number,
  random: () => number = Math.random
): ICard[] => {
  if (images.length < pairs) {
    throw new Error(`Deck has ${images.length} images, ${pairs} needed`);
  }
  const selected = shuffle(images, random).slice(0, pairs);

  return shuffle([...selected, ...selected], random).map((src, index) => ({
    id: String(index),
    src,
    matched: false,
  }));
};

/* the cards of a new game on a board, drawn from a deck */
export const dealBoard = (
  difficultyId: DifficultyId,
  deckId: DeckId,
  random: () => number = Math.random
): ICard[] => {
  const pairs = pairsFor(getDifficulty(difficultyId));
  return createCards(dealImages(deckId, pairs, random), pairs, random);
};
