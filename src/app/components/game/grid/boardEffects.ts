import {
  IPoint,
  IRect,
  centerOf,
  contains,
  createArc,
  createBolt,
  createFork,
  nearestOnRect,
  pointOnOutline,
  stepSprings,
  tiltFor,
  unrest,
} from "./lightning";

/*
 * Everything that moves on the board apart from the flip itself: cards that
 * lean to the cursor, lightning, sparks and shockwaves. It writes straight to
 * the cards and to one canvas, React does not render while it runs, and the
 * loop stops as soon as the board is still.
 */

export type EffectLevel = "calm" | "wild";

const LEVELS = {
  /* cards follow the cursor and settle without swinging */
  calm: { tilt: 20, lift: 14, stiffness: 260, damping: 32, spawn: 55 },
  /* loose springs: cards swing past their place and wobble back */
  wild: { tilt: 28, lift: 30, stiffness: 170, damping: 12, spawn: 45 },
};

/* the canvas is this much larger than the board, for bolts around edge cards */
const MARGIN = 12;
/* a pair is struck, and a miss is shaken, after the second card has turned */
const TURN_MS = 180;
const MATCH_MS = 520;
const MAX_SPARKS = 320;
const GRAVITY = 520;

/* what a card's springs move: degrees, pixels, and percent for the scale */
const RX = 0;
const RY = 1;
const RZ = 2;
const Z = 3;
const OX = 4;
const OY = 5;
const SCALE = 6;
const CHANNELS = 7;

interface IItem extends IRect {
  card: HTMLElement;
  tilt: HTMLElement;
  value: Float32Array;
  velocity: Float32Array;
  glow: number;
  raised: boolean;
}

interface IBolt {
  points: IPoint[];
  born: number;
  life: number;
  width: number;
}

interface ISpark extends IPoint {
  vx: number;
  vy: number;
  born: number;
  life: number;
  width: number;
  /* drawn in the bright colour of a bolt's core */
  hot: boolean;
  /* fireworks have colours of their own, "r, g, b" */
  color?: string;
}

/* a ring that pushes each card as it passes */
interface IWave extends IPoint {
  born: number;
  /* pixels a millisecond */
  speed: number;
  reach: number;
  power: number;
  hit: boolean[];
}

interface IFlash extends IPoint {
  radius: number;
  born: number;
  life: number;
}

/* a ring of soft light that opens once and pushes nothing */
interface IHalo extends IPoint {
  born: number;
  life: number;
  reach: number;
  width: number;
}

/* an outline around all the cards with lights running along it */
interface IShield {
  born: number;
  life: number;
  lights: number;
}

/* lightning between two cards, or around one, for a while */
interface IStrike {
  a: number;
  b: number;
  until: number;
  width: number;
  /* more bolts, to cards picked at random */
  chain: number;
  /* a spell's bolt: every one of them forks */
  fat?: boolean;
}

/* where a spell works, as positions of cards */
export interface ISpellPlace {
  target?: number;
  /* the cards it shows or lights up */
  shown: number[];
  /* the pairs it finds */
  found: number[][];
}

const FIREWORKS = [
  "255, 60, 170",
  "255, 225, 60",
  "60, 255, 190",
  "80, 150, 255",
  "255, 120, 40",
];

const between = (low: number, high: number) =>
  low + Math.random() * (high - low);

const sign = () => (Math.random() < 0.5 ? -1 : 1);

export const createBoardEffects = (
  board: HTMLElement,
  surface: HTMLCanvasElement,
  level: EffectLevel
) => {
  const context = surface.getContext("2d");
  if (!context) return null;

  const wild = level === "wild";
  const { tilt, lift, stiffness, damping, spawn: spawnMs } = LEVELS[level];
  const target = new Float32Array(CHANNELS);

  let items: IItem[] = [];
  let bolts: IBolt[] = [];
  let sparks: ISpark[] = [];
  let waves: IWave[] = [];
  let flashes: IFlash[] = [];
  let strikes: IStrike[] = [];
  let halos: IHalo[] = [];
  let shields: IShield[] = [];
  /* the whole board lit up for a blink */
  let glare = { born: 0, life: 0, strength: 0 };
  /* the board may scroll in here, see fitBoard: cards are measured unscrolled */
  let scroller: HTMLElement | null = null;
  let scrollX = 0;
  let scrollY = 0;
  /* things to do at a later frame, when the cards have been measured */
  let pending: { at: number; run: (now: number) => void }[] = [];
  let pointer: IPoint | null = null;
  let trail: IPoint | null = null;
  let stormUntil = 0;
  let nextPulse = 0;
  let stale = true;
  let frameId = 0;
  let ambientId = 0;
  let lastFrame = 0;
  let lastSpawn = 0;
  let ratio = 1;
  let accent = "255, 196, 10";
  let core = "255, 255, 255";

  const measure = () => {
    stale = false;

    const previous = items;
    const grid = board.querySelector<HTMLElement>(".card-grid");
    const inside = board.querySelector<HTMLElement>(".board-scroll");
    if (inside !== scroller) {
      scroller?.removeEventListener("scroll", handleScroll);
      scroller = inside;
      scroller?.addEventListener("scroll", handleScroll, { passive: true });
    }
    const left = (scroller?.offsetLeft ?? 0) + (grid?.offsetLeft ?? 0);
    const top = (scroller?.offsetTop ?? 0) + (grid?.offsetTop ?? 0);
    items = Array.from(
      grid?.querySelectorAll<HTMLElement>(".card") ?? []
    ).flatMap((card, i) => {
      const inner = card.querySelector<HTMLElement>(".card-tilt");
      if (!inner || !grid) return [];
      return {
        card,
        tilt: inner,
        x: left + card.offsetLeft,
        y: top + card.offsetTop,
        w: card.offsetWidth,
        h: card.offsetHeight,
        value: previous[i]?.value ?? new Float32Array(CHANNELS),
        velocity: previous[i]?.velocity ?? new Float32Array(CHANNELS),
        glow: previous[i]?.glow ?? 0,
        raised: previous[i]?.raised ?? false,
      };
    });

    ratio = Math.min(window.devicePixelRatio || 1, 2);
    const width = Math.round((board.clientWidth + MARGIN * 2) * ratio);
    const height = Math.round((board.clientHeight + MARGIN * 2) * ratio);
    /* setting the size clears the canvas, even to the size it has */
    if (surface.width !== width || surface.height !== height) {
      surface.width = width;
      surface.height = height;
    }

    const style = getComputedStyle(board);
    accent = style.getPropertyValue("--accent-rgb").trim() || accent;
    core = style.getPropertyValue("--bolt-core").trim() || core;
  };

  /* ---------- what can be put on the board ---------- */

  /* fireworks: larger sparks in one colour of their own, that live longer */
  const burst = (
    { x, y }: IPoint,
    count: number,
    speed: number,
    now: number,
    fireworks = false
  ) => {
    const size = fireworks ? 1.5 : 1;
    const color = fireworks
      ? FIREWORKS[Math.floor(Math.random() * FIREWORKS.length)]
      : undefined;

    for (let i = 0; i < count && sparks.length < MAX_SPARKS; i++) {
      const angle = Math.random() * Math.PI * 2;
      const velocity = speed * between(0.25, 1);
      sparks.push({
        x,
        y,
        vx: Math.cos(angle) * velocity,
        /* a little upwards, they fall anyway */
        vy: Math.sin(angle) * velocity - speed * 0.25,
        born: now,
        life: between(350, 850) * size,
        width: between(1.4, 3) * size,
        hot: Math.random() < 0.4,
        color: Math.random() < 0.75 ? color : undefined,
      });
    }
  };

  const add = (points: IPoint[], now: number, width = 1.9, fat = false) => {
    bolts.push({ points, born: now, life: between(90, 170), width });
    if (!(wild || fat) || points.length < 9) return;

    if (fat || Math.random() < 0.45) {
      bolts.push({
        points: createFork(points),
        born: now,
        life: between(70, 130),
        width: width * 0.6,
      });
    }
    /* now and then it spits where it lands */
    if (Math.random() < 0.3) burst(points[points.length - 1], 2, 110, now);
  };

  const arc = (rect: IRect, now: number, length = between(0.2, 0.5)) =>
    add(createArc(rect, Math.random(), length), now);

  /* a bolt from one card to somewhere on the near side of another */
  const jump = (
    from: IRect,
    to: IRect,
    now: number,
    width?: number,
    fat = false
  ) => {
    const start = nearestOnRect(from, centerOf(to));
    const nearest = nearestOnRect(to, start);
    const reach = Math.hypot(nearest.x - start.x, nearest.y - start.y) + to.w;

    let end = nearest;
    for (let tries = 0; tries < 4; tries++) {
      const point = pointOnOutline(to, Math.random());
      if (Math.hypot(point.x - start.x, point.y - start.y) < reach) {
        end = point;
        break;
      }
    }
    add(createBolt(start, end), now, width, fat);
  };

  const halo = ({ x, y }: IPoint, reach: number, now: number, width = 2) =>
    halos.push({ x, y, reach, width, born: now, life: 620 });

  /* the part of the board that is on screen, where the cards are measured */
  const view = () => ({
    x: scrollX,
    y: scrollY,
    w: board.clientWidth,
    h: board.clientHeight,
  });

  /* the middle of some cards and how far the furthest of them reaches */
  const spread = (from: IPoint, cards: IItem[]) =>
    cards.reduce((reach, item) => {
      const { x, y } = centerOf(item);
      return Math.max(reach, Math.hypot(x - from.x, y - from.y) + item.w * 0.7);
    }, 0);

  /* a box around every card */
  const bounds = (): IRect | null => {
    if (!items.length) return null;
    const x = Math.min(...items.map((item) => item.x)) - 7;
    const y = Math.min(...items.map((item) => item.y)) - 7;
    return {
      x,
      y,
      w: Math.max(...items.map((item) => item.x + item.w)) + 7 - x,
      h: Math.max(...items.map((item) => item.y + item.h)) + 7 - y,
    };
  };

  const flash = ({ x, y }: IPoint, radius: number, now: number) =>
    flashes.push({ x, y, radius, born: now, life: 320 });

  const wave = ({ x, y }: IPoint, power: number, reach: number, now: number) =>
    waves.push({ x, y, born: now, speed: 0.9, reach, power, hit: [] });

  const later = (delay: number, run: (now: number) => void) => {
    pending.push({ at: performance.now() + delay, run });
    stale = true;
    start();
  };

  const anyItem = () => items[Math.floor(Math.random() * items.length)];

  /* ---------- one frame ---------- */

  const pushCards = (now: number) => {
    waves = waves.filter(({ born, speed, reach }) => {
      return (now - born) * speed < reach + 40;
    });

    waves.forEach((ring) => {
      const radius = (now - ring.born) * ring.speed;

      items.forEach((item, i) => {
        if (ring.hit[i]) return;

        const middle = centerOf(item);
        const dx = middle.x - ring.x;
        const dy = middle.y - ring.y;
        const distance = Math.hypot(dx, dy);
        if (distance > radius) return;

        ring.hit[i] = true;
        const force = ring.power * Math.max(0, 1 - distance / ring.reach);
        const ux = distance ? dx / distance : 0;
        const uy = distance ? dy / distance : 0;

        /* thrown back, away from where the ring started */
        item.velocity[RY] += ux * force;
        item.velocity[RX] -= uy * force;
        item.velocity[Z] += force * 0.5;
        item.velocity[OX] += ux * force * 0.25;
        item.velocity[OY] += uy * force * 0.25;
      });
    });
  };

  const moveCards = (seconds: number) => {
    /* springs fall apart on a long step: two short ones on a slow frame */
    const steps = seconds > 1 / 90 ? 2 : 1;
    const glowEase = 1 - 0.8 ** (seconds * 60);
    let moving = false;

    items.forEach((item) => {
      const middle = centerOf(item);
      const dx = pointer ? pointer.x - middle.x : 0;
      const dy = pointer ? pointer.y - middle.y : 0;
      const lean = pointer
        ? tiltFor(dx, dy, item.w, tilt)
        : { x: 0, y: 0, glow: 0 };

      target.fill(0);
      target[RX] = lean.x;
      target[RY] = lean.y;
      target[Z] = lean.glow * lift;
      if (wild && lean.glow) {
        /* cards around the cursor make room for it */
        const distance = Math.hypot(dx, dy) || 1;
        const push = 4 * lean.glow * (1 - lean.glow) * item.w * 0.06;
        target[OX] = (-dx / distance) * push;
        target[OY] = (-dy / distance) * push;
      }

      const { value, velocity, tilt: element } = item;
      const { style } = element;
      const rest =
        unrest(value, velocity, target) + Math.abs(lean.glow - item.glow);

      if (rest < 0.05) {
        value.set(target);
        velocity.fill(0);
        item.glow = lean.glow;
        /* arrived: flat cards go back to the stylesheet */
        if (!lean.glow && style.transform) {
          style.removeProperty("transform");
          style.removeProperty("--glare");
          item.card.style.removeProperty("z-index");
          item.raised = false;
        }
        return;
      }

      moving = true;
      for (let step = 0; step < steps; step++) {
        stepSprings(
          value,
          velocity,
          target,
          stiffness,
          damping,
          seconds / steps
        );
      }
      item.glow += (lean.glow - item.glow) * glowEase;

      style.transform =
        `translate3d(${value[OX].toFixed(1)}px, ${value[OY].toFixed(1)}px, ` +
        `${value[Z].toFixed(1)}px) rotateX(${value[RX].toFixed(2)}deg) ` +
        `rotateY(${value[RY].toFixed(2)}deg) rotateZ(${value[RZ].toFixed(2)}deg) ` +
        `scale(${(1 + value[SCALE] / 100).toFixed(3)})`;
      style.setProperty("--glare", item.glow.toFixed(3));
      if (pointer) {
        style.setProperty(
          "--glare-x",
          `${(((pointer.x - item.x) / item.w) * 100).toFixed(1)}%`
        );
        style.setProperty(
          "--glare-y",
          `${(((pointer.y - item.y) / item.h) * 100).toFixed(1)}%`
        );
      }

      /* a card that jumps out goes over its neighbours */
      const raised = value[Z] > 6 || value[SCALE] > 3;
      if (raised !== item.raised) {
        item.raised = raised;
        if (raised) item.card.style.zIndex = "1";
        else item.card.style.removeProperty("z-index");
      }
    });

    return moving;
  };

  const spawn = (now: number) => {
    lastSpawn = now;

    strikes = strikes.filter(({ until }) => now < until);
    strikes.forEach(({ a, b, width, chain, fat }) => {
      const from = items[a];
      const to = items[b];
      if (!from || !to) return;

      arc(from, now, between(0.4, 0.8));
      if (from === to) return;

      arc(to, now, between(0.4, 0.8));
      jump(from, to, now, width, fat);
      if (wild) jump(to, from, now, width * 0.55);
      for (let i = 0; i < chain; i++) {
        jump(Math.random() < 0.5 ? from : to, anyItem(), now, 1.3);
      }
    });

    if (now < stormUntil && items.length > 1) {
      for (let i = 0; i < (wild ? 3 : 1); i++) {
        jump(anyItem(), anyItem(), now, between(1.6, 3));
      }
      if (wild) arc(anyItem(), now, between(0.5, 1));

      if (wild && now >= nextPulse) {
        nextPulse = now + 300;
        const seen = view();
        const middle = { x: seen.x + seen.w / 2, y: seen.y + seen.h / 2 };
        const size = Math.max(seen.w, seen.h);
        wave(middle, 210, size, now);

        /* fireworks */
        const where = {
          x: seen.x + between(0.12, 0.88) * seen.w,
          y: seen.y + between(0.1, 0.7) * seen.h,
        };
        burst(where, 48, 380, now, true);
        flash(where, size * 0.22, now);
      }
    }

    const cursor = pointer;
    if (!cursor) return;

    const hovered = items.find((item) => contains(item, cursor));
    if (hovered) {
      /* like a plasma ball: from the cursor to the edge of its card */
      add(createBolt(cursor, pointOnOutline(hovered, Math.random())), now);
      if (Math.random() < (wild ? 0.8 : 0.5)) {
        add(
          createBolt(cursor, pointOnOutline(hovered, Math.random())),
          now,
          1.3
        );
      }
      arc(hovered, now, between(0.3, 0.6));
    }

    items.forEach((item) => {
      if (item === hovered || Math.random() > item.glow * 1.6) return;

      if (hovered) jump(hovered, item, now, 1.5);
      else add(createBolt(cursor, nearestOnRect(item, cursor)), now);
      if (Math.random() < item.glow * 1.5) {
        arc(item, now, between(0.12, 0.3));
      }
    });
  };

  const moveSparks = (seconds: number) => {
    const drag = 1 - Math.min(1, seconds * 1.4);
    sparks.forEach((spark) => {
      spark.vy += GRAVITY * seconds;
      spark.vx *= drag;
      spark.x += spark.vx * seconds;
      spark.y += spark.vy * seconds;
    });
  };

  const draw = (now: number) => {
    context.setTransform(1, 0, 0, 1, 0, 0);
    context.clearRect(0, 0, surface.width, surface.height);
    context.setTransform(
      ratio,
      0,
      0,
      ratio,
      (MARGIN - scrollX) * ratio,
      (MARGIN - scrollY) * ratio
    );
    context.lineJoin = "bevel";
    context.lineCap = "round";
    context.shadowBlur = 0;

    if (now - glare.born < glare.life) {
      /* brightest in the middle of what is on screen, gone at its edges */
      const fade = 1 - (now - glare.born) / glare.life;
      const alpha = fade * fade * glare.strength;
      const wide = board.clientWidth / 2 + MARGIN;
      const high = board.clientHeight / 2 + MARGIN;
      const light = context.createRadialGradient(0, 0, 0, 0, 0, wide);
      light.addColorStop(0, `rgba(${core}, ${alpha})`);
      light.addColorStop(0.5, `rgba(${accent}, ${alpha * 0.5})`);
      light.addColorStop(1, `rgba(${accent}, 0)`);

      /* a circle of light, squeezed to the shape of the board */
      context.save();
      context.translate(scrollX + wide - MARGIN, scrollY + high - MARGIN);
      context.scale(1, high / wide);
      context.fillStyle = light;
      context.fillRect(-wide, -wide, wide * 2, wide * 2);
      context.restore();
    }

    halos.forEach(({ x, y, born, life, reach, width }) => {
      const t = (now - born) / life;
      const radius = reach * (1 - (1 - t) ** 3);
      const alpha = 1 - t;

      context.beginPath();
      context.arc(x, y, radius, 0, Math.PI * 2);
      context.strokeStyle = `rgba(${accent}, ${alpha * 0.3})`;
      context.lineWidth = width * 5;
      context.stroke();
      context.strokeStyle = `rgba(${core}, ${alpha * 0.85})`;
      context.lineWidth = width;
      context.stroke();
    });

    const box = shields.length ? bounds() : null;
    shields.forEach(({ born, life, lights }) => {
      if (!box) return;
      const t = (now - born) / life;
      const alpha = Math.sin(Math.PI * t);

      context.beginPath();
      for (let i = 0; i <= 48; i++) {
        const { x, y } = pointOnOutline(box, i / 48);
        if (i) context.lineTo(x, y);
        else context.moveTo(x, y);
      }
      context.strokeStyle = `rgba(${accent}, ${alpha * 0.55})`;
      context.lineWidth = 5;
      context.stroke();

      /* lights that run once around while it stands */
      for (let light = 0; light < lights; light++) {
        context.beginPath();
        for (let i = 0; i <= 10; i++) {
          const { x, y } = pointOnOutline(box, t + light / lights + i * 0.008);
          if (i) context.lineTo(x, y);
          else context.moveTo(x, y);
        }
        context.strokeStyle = `rgba(${core}, ${alpha})`;
        context.lineWidth = 3;
        context.stroke();
      }
    });

    flashes.forEach(({ x, y, radius, born, life }) => {
      const alpha = 1 - (now - born) / life;
      const light = context.createRadialGradient(x, y, 0, x, y, radius);
      light.addColorStop(0, `rgba(${accent}, ${alpha * 0.55})`);
      light.addColorStop(1, `rgba(${accent}, 0)`);
      context.fillStyle = light;
      context.fillRect(x - radius, y - radius, radius * 2, radius * 2);
    });

    waves.forEach(({ x, y, born, speed, reach }) => {
      const radius = (now - born) * speed;
      const alpha = Math.max(0, 1 - radius / reach);

      context.beginPath();
      context.arc(x, y, radius, 0, Math.PI * 2);
      context.strokeStyle = `rgba(${accent}, ${alpha * 0.3})`;
      context.lineWidth = 12;
      context.stroke();
      context.strokeStyle = `rgba(${core}, ${alpha * 0.75})`;
      context.lineWidth = 2;
      context.stroke();
    });

    bolts.forEach(({ points, born, life, width }) => {
      const alpha = 1 - (now - born) / life;

      context.beginPath();
      points.forEach(({ x, y }, i) =>
        i ? context.lineTo(x, y) : context.moveTo(x, y)
      );

      /* a wide soft line in the theme's colour, a thin bright one on top */
      context.shadowColor = `rgba(${accent}, ${alpha})`;
      context.shadowBlur = 12 * ratio;
      context.strokeStyle = `rgba(${accent}, ${alpha * 0.9})`;
      context.lineWidth = width * 1.8;
      context.stroke();

      context.shadowBlur = 0;
      context.strokeStyle = `rgba(${core}, ${alpha})`;
      context.lineWidth = width * 0.6;
      context.stroke();
    });

    /* a spark is a short line along the way it flies */
    sparks.forEach(({ x, y, vx, vy, born, life, width, hot, color }) => {
      const alpha = 1 - (now - born) / life;

      context.beginPath();
      context.moveTo(x, y);
      context.lineTo(x - vx * 0.05, y - vy * 0.05);
      context.strokeStyle = `rgba(${color ?? (hot ? core : accent)}, ${alpha})`;
      context.lineWidth = width;
      context.stroke();
    });
  };

  const frame = (now: number) => {
    frameId = 0;
    if (stale) measure();

    const seconds =
      (lastFrame ? Math.min(now - lastFrame, 50) : 1000 / 60) / 1000;
    lastFrame = now;

    const due = pending.filter(({ at }) => at <= now);
    pending = pending.filter(({ at }) => at > now);
    due.forEach(({ run }) => run(now));

    pushCards(now);
    const moving = moveCards(seconds);

    const busy = pointer || strikes.length || now < stormUntil;
    if (busy && now - lastSpawn >= spawnMs) spawn(now);

    moveSparks(seconds);
    bolts = bolts.filter(({ born, life }) => now - born < life);
    sparks = sparks.filter(({ born, life }) => now - born < life);
    flashes = flashes.filter(({ born, life }) => now - born < life);
    halos = halos.filter(({ born, life }) => now - born < life);
    shields = shields.filter(({ born, life }) => now - born < life);
    scrollX = scroller?.scrollLeft ?? 0;
    scrollY = scroller?.scrollTop ?? 0;
    draw(now);

    if (
      moving ||
      busy ||
      pending.length ||
      bolts.length ||
      sparks.length ||
      waves.length ||
      flashes.length ||
      halos.length ||
      shields.length ||
      now - glare.born < glare.life
    ) {
      start();
    } else {
      lastFrame = 0;
    }
  };

  const start = () => {
    if (!frameId) frameId = requestAnimationFrame(frame);
  };

  /* ---------- the cursor ---------- */

  const place = (event: PointerEvent): IPoint => {
    const { left, top } = board.getBoundingClientRect();
    return {
      x: event.clientX - left + (scroller?.scrollLeft ?? 0),
      y: event.clientY - top + (scroller?.scrollTop ?? 0),
    };
  };

  /* what is drawn moves with the cards under it */
  const handleScroll = () => start();

  const handleMove = (event: PointerEvent) => {
    /* a finger has no hover: the board would be left tilted after a tap */
    if (event.pointerType === "touch") return;

    if (!pointer) stale = true;
    pointer = place(event);

    /* a fast cursor leaves sparks behind */
    if (wild && trail && sparks.length < MAX_SPARKS) {
      const dx = pointer.x - trail.x;
      const dy = pointer.y - trail.y;
      if (Math.hypot(dx, dy) > 18) {
        sparks.push({
          ...pointer,
          vx: -dx * 2 + between(-70, 70),
          vy: -dy * 2 + between(-90, 30),
          born: performance.now(),
          life: between(250, 520),
          width: between(1, 2),
          hot: Math.random() < 0.5,
        });
      }
    }
    trail = pointer;
    start();
  };

  const handleLeave = () => {
    pointer = null;
    trail = null;
    start();
  };

  /* a click or a tap sends a ring over the board, wherever it lands */
  const handleDown = (event: PointerEvent) => {
    const where = place(event);
    later(0, (now) => {
      const size = items[0]?.w ?? 80;
      wave(where, 240, size * 3.4, now);
      burst(where, 10, 230, now);
      flash(where, size * 0.9, now);
    });
  };

  /* now and then a card crackles by itself */
  const ambient = () => {
    ambientId = window.setTimeout(ambient, between(2600, 6000));
    if (document.hidden || pointer || strikes.length || pending.length) return;

    later(0, (now) => {
      if (now < stormUntil || !items.length) return;

      const index = Math.floor(Math.random() * items.length);
      const item = items[index];
      strikes.push({
        a: index,
        b: index,
        until: now + 260,
        width: 1.6,
        chain: 0,
      });
      item.velocity[Z] += 170;
      item.velocity[RZ] += sign() * 90;

      /* and sometimes it reaches for the card next to it */
      const next = items[index + sign()];
      if (next && Math.random() < 0.5) jump(item, next, now, 1.5);
    });
  };

  const observer =
    typeof ResizeObserver === "undefined"
      ? null
      : new ResizeObserver(() => {
          stale = true;
        });
  observer?.observe(board);

  board.addEventListener("pointermove", handleMove);
  board.addEventListener("pointerleave", handleLeave);
  board.addEventListener("pointercancel", handleLeave);
  if (wild) {
    board.addEventListener("pointerdown", handleDown);
    ambientId = window.setTimeout(ambient, between(2600, 6000));
  }

  return {
    /* the positions of the two cards that have just been matched */
    match([a, b]: number[], streak: number) {
      later(TURN_MS, (now) => {
        const combo = Math.min(streak, 6);
        strikes.push({
          a,
          b,
          until: now + MATCH_MS + (wild ? combo * 70 : 0),
          width: 2.8,
          chain: wild && combo >= 3 ? combo - 2 : 0,
        });

        [items[a], items[b]].forEach((item, i) => {
          if (!item) return;

          /* the pair jumps out of the board */
          item.velocity[Z] += wild ? 480 : 200;
          item.velocity[SCALE] += wild ? 230 : 120;
          if (!wild) return;

          item.velocity[RZ] += (i ? -1 : 1) * 260;
          burst(centerOf(item), 12 + combo * 5, 280, now, combo >= 3);
          flash(centerOf(item), item.w * 1.2, now);
          wave(centerOf(item), 110, item.w * 2.8, now);
        });

        /* a long streak rattles every card */
        if (wild && combo >= 3) {
          items.forEach(({ velocity }) => {
            velocity[RZ] += between(-1, 1) * 40 * combo;
            velocity[OX] += between(-1, 1) * 25 * combo;
            velocity[OY] += between(-1, 1) * 25 * combo;
          });
        }
      });
    },

    /* the two cards that do not match shake their heads */
    mismatch(positions: number[]) {
      later(TURN_MS + 120, (now) => {
        positions.forEach((position, i) => {
          const item = items[position];
          if (!item) return;

          const side = i ? -1 : 1;
          item.velocity[RZ] += side * (wild ? 380 : 200);
          item.velocity[OX] += side * (wild ? 150 : 80);
          if (wild) burst(centerOf(item), 4, 90, now);
        });
      });
    },

    /* a storm over the finished board */
    win() {
      later(TURN_MS + 150, (now) => {
        stormUntil = now + (wild ? 2800 : 1100);
        nextPulse = now;
      });
    },

    /* the colours of the board have changed: read them again */
    refresh() {
      stale = true;
    },

    /*
     * A spell was cast. Every spell has a look of its own, a higher tier has
     * more of it, and calm keeps the light but leaves the cards where they are.
     */
    spell(kind: string, tier: number, { target, shown, found }: ISpellPlace) {
      later(0, (now) => {
        const from = target === undefined ? undefined : items[target];
        const cards = shown.flatMap((position) => items[position] ?? []);
        const seen = view();
        const middle = { x: seen.x + seen.w / 2, y: seen.y + seen.h / 2 };
        const size = Math.max(seen.w, seen.h);

        if (kind === "glimpse" && from) {
          /* light opens over the cards that turn */
          const centre = centerOf(from);
          const reach = spread(centre, cards);
          flash(centre, reach * 1.2, now);
          for (let ring = 0; ring < (wild ? tier : 1); ring++) {
            later(ring * 130, (at) => halo(centre, reach, at, 1.5 + tier));
          }
          if (!wild) return;
          cards.forEach((item) => {
            item.velocity[Z] += 120 + tier * 40;
            burst(centerOf(item), tier, 90, now);
          });
        }

        if (kind === "echo" && from) {
          /* sonar: rings from the card, and what they find answers */
          const centre = centerOf(from);
          const reach = spread(centre, cards);
          for (let ring = 0; ring < (wild ? 2 + tier : 2); ring++) {
            later(ring * 170, (at) => halo(centre, reach, at, 1.4));
          }
          cards.forEach((item) => {
            const { x, y } = centerOf(item);
            const away = Math.hypot(x - centre.x, y - centre.y);
            later(Math.min(520, (away / Math.max(reach, 1)) * 520), (at) => {
              flash({ x, y }, item.w * (0.8 + tier * 0.15), at);
              if (!wild) return;
              item.velocity[Z] += 150;
              item.velocity[SCALE] += 60;
            });
          });
        }

        if (kind === "ward") {
          shields.push({ born: now, life: 1100 + tier * 250, lights: tier });
          if (wild) wave(middle, 60 + tier * 30, size, now);
        }

        if (kind === "chain") {
          found.forEach(([a, b], hop) => {
            /* the bolt gets to the second pair a moment after the first */
            later(hop * 240, (at) => {
              const previous = found[hop - 1];
              const until = at + (wild ? 620 : 380) + tier * 60;
              const width = (wild ? 4.2 : 3) + tier * 0.6;
              if (previous) {
                strikes.push({
                  a: previous[1],
                  b: a,
                  until,
                  width,
                  chain: 0,
                  fat: true,
                });
              }
              strikes.push({
                a,
                b,
                until,
                width,
                chain: wild ? tier : 0,
                fat: true,
              });

              [items[a], items[b]].forEach((item, i) => {
                if (!item) return;
                flash(centerOf(item), item.w * 1.6, at);
                item.velocity[Z] += wild ? 520 : 200;
                item.velocity[SCALE] += wild ? 260 : 120;
                if (!wild) return;
                item.velocity[RZ] += (i ? -1 : 1) * 300;
                burst(centerOf(item), 16 + tier * 6, 320, at, tier === 3);
                wave(centerOf(item), 130 + tier * 20, item.w * 3.2, at);
              });
            });
          });
          const twin = items[found[0]?.[1]];
          if (twin && cards.length) {
            later(300, (at) =>
              halo(centerOf(twin), spread(centerOf(twin), cards), at, 3)
            );
          }
        }

        if (kind === "nova") {
          /* a blinding flash, then rings that throw the cards back */
          glare = {
            born: now,
            life: 420 + tier * 120,
            strength: wild ? 0.85 : 0.5,
          };
          for (let ring = 0; ring < (wild ? tier : 1); ring++) {
            later(ring * 190, (at) => {
              wave(middle, wild ? 240 + tier * 50 : 70, size * 1.1, at);
              halo(middle, size * 0.75, at, 2 + tier);
            });
          }
          if (wild) {
            burst(middle, 30 + tier * 14, 420 + tier * 60, now, tier === 3);
          }
        }
      });
    },

    /* the ward takes a miss: it flares up and cracks around the two cards */
    forgive(positions: number[]) {
      later(TURN_MS + 120, (now) => {
        shields.push({ born: now, life: 700, lights: 0 });
        positions.forEach((position) => {
          const item = items[position];
          if (!item) return;

          const centre = centerOf(item);
          flash(centre, item.w * 1.4, now);
          for (let crack = 0; crack < (wild ? 6 : 3); crack++) {
            const angle = Math.random() * Math.PI * 2;
            const length = item.w * between(0.9, 1.7);
            bolts.push({
              points: createBolt(
                pointOnOutline(item, Math.random()),
                {
                  x: centre.x + Math.cos(angle) * length,
                  y: centre.y + Math.sin(angle) * length,
                },
                Math.random,
                0.3
              ),
              born: now,
              life: between(260, 420),
              width: 1.6,
            });
          }
          if (wild) burst(centre, 14, 240, now);
        });
      });
    },

    destroy() {
      cancelAnimationFrame(frameId);
      window.clearTimeout(ambientId);
      observer?.disconnect();
      board.removeEventListener("pointermove", handleMove);
      board.removeEventListener("pointerleave", handleLeave);
      board.removeEventListener("pointercancel", handleLeave);
      board.removeEventListener("pointerdown", handleDown);
      scroller?.removeEventListener("scroll", handleScroll);

      items.forEach(({ card, tilt: element }) => {
        element.style.removeProperty("transform");
        element.style.removeProperty("--glare");
        card.style.removeProperty("z-index");
      });
      context.setTransform(1, 0, 0, 1, 0, 0);
      context.clearRect(0, 0, surface.width, surface.height);
    },
  };
};

export type BoardEffects = NonNullable<ReturnType<typeof createBoardEffects>>;
