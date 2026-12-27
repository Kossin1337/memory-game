/* The geometry and physics of the board effects. No DOM in here, see boardEffects. */

export interface IPoint {
  x: number;
  y: number;
}

export interface IRect extends IPoint {
  w: number;
  h: number;
}

type Random = () => number;

/* how far a card notices the cursor, in card sizes from its centre */
export const REACH = 1.9;
export const MAX_TILT = 20;
/* the tilt grows up to here, the edge of the card, and fades after it */
const PEAK = 0.55;

export interface ITilt {
  /* degrees for rotateX and rotateY */
  x: number;
  y: number;
  /* 1 under the cursor, 0 out of reach */
  glow: number;
}

/*
 * A card turns its face to the cursor: flat right under it, leaning the most
 * when the cursor is at its edge, flat again once out of reach.
 */
export const tiltFor = (
  dx: number,
  dy: number,
  size: number,
  max = MAX_TILT
): ITilt => {
  const distance = Math.hypot(dx, dy);
  const d = distance / size;
  if (d >= REACH || size <= 0) return { x: 0, y: 0, glow: 0 };

  const glow = (1 - d / REACH) ** 2;
  if (distance === 0) return { x: 0, y: 0, glow };

  const strength = d < PEAK ? d / PEAK : ((REACH - d) / (REACH - PEAK)) ** 1.5;
  const angle = max * strength;

  /* a positive rotateY faces right, a positive rotateX faces up */
  return { x: (-dy / distance) * angle, y: (dx / distance) * angle, glow };
};

export const centerOf = ({ x, y, w, h }: IRect): IPoint => ({
  x: x + w / 2,
  y: y + h / 2,
});

export const contains = ({ x, y, w, h }: IRect, point: IPoint) =>
  point.x >= x && point.x <= x + w && point.y >= y && point.y <= y + h;

/* the point of the rectangle closest to a point outside of it */
export const nearestOnRect = (
  { x, y, w, h }: IRect,
  point: IPoint
): IPoint => ({
  x: Math.min(x + w, Math.max(x, point.x)),
  y: Math.min(y + h, Math.max(y, point.y)),
});

/* a point on the outline, t runs clockwise from the top left corner */
export const pointOnOutline = ({ x, y, w, h }: IRect, t: number): IPoint => {
  let along = (((t % 1) + 1) % 1) * 2 * (w + h);

  if (along < w) return { x: x + along, y };
  along -= w;
  if (along < h) return { x: x + w, y: y + along };
  along -= h;
  if (along < w) return { x: x + w - along, y: y + h };
  return { x, y: y + h - (along - w) };
};

/*
 * A jagged line between two points, by midpoint displacement: each pass moves
 * the middle of every segment sideways, half as far as the pass before.
 */
export const createBolt = (
  from: IPoint,
  to: IPoint,
  random: Random = Math.random,
  roughness = 0.2
): IPoint[] => {
  let points = [from, to];
  let segment = Math.hypot(to.x - from.x, to.y - from.y);
  let offset = segment * roughness;

  while (segment > 7 && points.length < 64) {
    const next = [points[0]];
    for (let i = 1; i < points.length; i++) {
      const a = points[i - 1];
      const b = points[i];
      const length = Math.hypot(b.x - a.x, b.y - a.y) || 1;
      const shift = (random() * 2 - 1) * offset;

      next.push(
        {
          x: (a.x + b.x) / 2 + (-(b.y - a.y) / length) * shift,
          y: (a.y + b.y) / 2 + ((b.x - a.x) / length) * shift,
        },
        b
      );
    }
    points = next;
    segment /= 2;
    offset /= 2;
  }
  return points;
};

/* electricity crawling along part of a card's outline */
export const createArc = (
  rect: IRect,
  start: number,
  length: number,
  random: Random = Math.random,
  jitter = 3
): IPoint[] => {
  const steps = Math.max(4, Math.round((length * 2 * (rect.w + rect.h)) / 7));
  const middle = centerOf(rect);

  return Array.from({ length: steps + 1 }, (_, i) => {
    const point = pointOnOutline(rect, start + (length * i) / steps);
    /* in and out along the line from the centre, which is cheap and close
       enough to the normal of the outline */
    const push = 1 + ((random() * 2 - 1) * jitter) / (rect.w / 2);
    return {
      x: middle.x + (point.x - middle.x) * push,
      y: middle.y + (point.y - middle.y) * push,
    };
  });
};

/* a side branch: it leaves the bolt somewhere in the middle, at an angle */
export const createFork = (
  bolt: IPoint[],
  random: Random = Math.random
): IPoint[] => {
  if (bolt.length < 3) return [];

  const from = bolt[Math.floor(bolt.length * (0.25 + random() * 0.45))];
  const end = bolt[bolt.length - 1];
  const turn = (random() < 0.5 ? -1 : 1) * (0.35 + random() * 0.45);
  const scale = 0.35 + random() * 0.35;
  const dx = (end.x - from.x) * scale;
  const dy = (end.y - from.y) * scale;

  return createBolt(
    from,
    {
      x: from.x + dx * Math.cos(turn) - dy * Math.sin(turn),
      y: from.y + dx * Math.sin(turn) + dy * Math.cos(turn),
    },
    random,
    0.25
  );
};

type Numbers = { [index: number]: number; length: number };

/*
 * One step of a damped spring for each value, in place. A low damping lets
 * the value swing past its target a few times: that is the wobble of a card.
 */
export const stepSprings = (
  value: Numbers,
  velocity: Numbers,
  target: Numbers,
  stiffness: number,
  damping: number,
  seconds: number
) => {
  for (let i = 0; i < value.length; i++) {
    velocity[i] +=
      ((target[i] - value[i]) * stiffness - velocity[i] * damping) * seconds;
    value[i] += velocity[i] * seconds;
  }
};

/* how far the springs are from standing still on their targets */
export const unrest = (value: Numbers, velocity: Numbers, target: Numbers) => {
  let sum = 0;
  for (let i = 0; i < value.length; i++) {
    sum += Math.abs(target[i] - value[i]) + Math.abs(velocity[i]) * 0.02;
  }
  return sum;
};
