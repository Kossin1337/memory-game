export interface ICard {
  id: string;
  src: string;
  matched: boolean;
}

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
