const MAX_CARD_SIZE = 180;
const MIN_CARD_SIZE = 24;

/* the gap on a roomy screen, by number of columns */
const MAX_GAP: Record<number, number> = {
  4: 16,
  5: 12,
  6: 8,
  7: 5.6,
  8: 5,
  9: 4.5,
  10: 4,
};

/* a finger needs this much of a card, see fitBoard */
export const TOUCH_CARD_SIZE = 40;
/* a board that fits with cards this close to it is not worth scrolling */
const NEARLY = 3;

export interface IBoardFit {
  /* true when the board is turned on its side to suit a tall game area */
  transposed: boolean;
  size: number;
  gap: number;
  /* the one way the board scrolls when it is larger than its area */
  scroll: "x" | "y" | null;
}

/*
 * The largest square cards that let the whole board fit in width x height.
 * With touchSize (a big board under a finger) cards are never much smaller
 * than that: a board that would need smaller ones keeps them at that size and
 * scrolls one way instead, turned so that it has to scroll the least.
 */
export const fitBoard = (
  width: number,
  height: number,
  rows: number,
  cols: number,
  touchSize = 0
): IBoardFit => {
  const gap = Math.min(
    MAX_GAP[cols] ?? 8,
    Math.max(cols > 7 ? 3 : 4, Math.min(width, height) * 0.03)
  );
  const span = (count: number, size: number) =>
    count * size + (count - 1) * gap;
  const fill = (space: number, count: number) =>
    Math.floor(((space - (count - 1) * gap) / count) * 100) / 100;
  const sizeFor = (across: number, down: number) => {
    const size = Math.min(
      MAX_CARD_SIZE,
      fill(width, across),
      fill(height, down)
    );
    return Math.max(MIN_CARD_SIZE, size);
  };

  const upright = sizeFor(cols, rows);
  const turned = sizeFor(rows, cols);
  /* a tie keeps the board upright */
  const transposed = turned > upright + 0.5;
  const size = transposed ? turned : upright;
  if (size >= touchSize - NEARLY) {
    return { transposed, size, gap, scroll: null };
  }

  /* both ways up: how far the board sticks out of its area with touch cards */
  const ways = [false, true].map((turn) => {
    const across = turn ? rows : cols;
    const down = turn ? cols : rows;
    const x = Math.max(0, span(across, touchSize) - width);
    const y = Math.max(0, span(down, touchSize) - height);
    return { turn, across, down, x, y };
  });
  const oneWay = ways
    .filter(({ x, y }) => x === 0 || y === 0)
    .sort((a, b) => a.x + a.y - (b.x + b.y))[0];
  if (oneWay) {
    return {
      transposed: oneWay.turn,
      size: touchSize,
      gap,
      scroll: oneWay.y > 0 ? "y" : "x",
    };
  }

  /* too small a screen even for that: the largest cards that fill one side */
  const best = ways
    .flatMap(({ turn, across, down }) => [
      { turn, scroll: "y" as const, size: fill(width, across) },
      { turn, scroll: "x" as const, size: fill(height, down) },
    ])
    .sort((a, b) => b.size - a.size)[0];
  return {
    transposed: best.turn,
    size: Math.max(MIN_CARD_SIZE, best.size),
    gap,
    scroll: best.scroll,
  };
};
