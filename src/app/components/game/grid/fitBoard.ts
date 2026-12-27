const MAX_CARD_SIZE = 180;
const MIN_CARD_SIZE = 24;

/* the gap on a roomy screen, by number of columns */
const MAX_GAP: Record<number, number> = { 4: 16, 5: 12, 6: 8, 7: 5.6 };

export interface IBoardFit {
  /* true when the board is turned on its side to suit a tall game area */
  transposed: boolean;
  size: number;
  gap: number;
}

/* the largest square cards that let the whole board fit in width x height */
export const fitBoard = (
  width: number,
  height: number,
  rows: number,
  cols: number
): IBoardFit => {
  const gap = Math.min(
    MAX_GAP[cols] ?? 8,
    Math.max(4, Math.min(width, height) * 0.03)
  );
  const sizeFor = (across: number, down: number) => {
    const size = Math.min(
      MAX_CARD_SIZE,
      (width - (across - 1) * gap) / across,
      (height - (down - 1) * gap) / down
    );
    return Math.max(MIN_CARD_SIZE, Math.floor(size * 100) / 100);
  };

  const upright = sizeFor(cols, rows);
  const turned = sizeFor(rows, cols);
  /* a tie keeps the board upright */
  const transposed = turned > upright + 0.5;

  return { transposed, size: transposed ? turned : upright, gap };
};
