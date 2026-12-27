import { RefObject, useEffect, useRef } from "react";

import {
  IPoint,
  IRect,
  centerOf,
  contains,
  createArc,
  createBolt,
  nearestOnRect,
  pointOnOutline,
  tiltFor,
} from "./lightning";

/* the canvas is this much larger than the board, for bolts around edge cards */
const MARGIN = 12;
/* how much of the remaining tilt is covered in a 60th of a second */
const EASE = 0.2;
const FRAME_MS = 1000 / 60;
const SPAWN_MS = 55;
/* a matched pair is struck after the second card has turned */
const MATCH_DELAY_MS = 180;
const MATCH_MS = 520;

interface IItem extends IRect {
  tilt: HTMLElement;
  rx: number;
  ry: number;
  glow: number;
}

interface IBolt {
  points: IPoint[];
  born: number;
  life: number;
  width: number;
}

interface IStrike {
  a: number;
  b: number;
  from: number;
  until: number;
}

const between = (low: number, high: number) =>
  low + Math.random() * (high - low);

/*
 * The cards near the cursor turn to face it and lightning jumps between them;
 * a matched pair is struck once. Everything is written straight to the DOM
 * and a canvas: the board does not render again while the cursor moves.
 *
 * `matched` holds the positions of the matched cards.
 */
export const useBoardEffects = (
  wrapper: RefObject<HTMLElement>,
  enabled: boolean,
  matched: number[]
) => {
  const canvas = useRef<HTMLCanvasElement>(null);
  const strike = useRef<(positions: number[]) => void>(() => {});
  const known = useRef<number[] | null>(null);

  useEffect(() => {
    const board = wrapper.current;
    const surface = canvas.current;
    const context = surface?.getContext("2d");
    if (!enabled || !board || !surface || !context) return;
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;

    let items: IItem[] = [];
    let bolts: IBolt[] = [];
    let strikes: IStrike[] = [];
    let pointer: IPoint | null = null;
    let stale = true;
    let frameId = 0;
    let lastFrame = 0;
    let lastSpawn = 0;
    let ratio = 1;
    let accent = "255, 196, 10";
    let core = "255, 255, 255";

    const measure = () => {
      stale = false;

      const previous = items;
      const grid = board.querySelector<HTMLElement>(".card-grid");
      items = Array.from(
        grid?.querySelectorAll<HTMLElement>(".card") ?? []
      ).flatMap((card, i) => {
        const tilt = card.querySelector<HTMLElement>(".card-tilt");
        if (!tilt || !grid) return [];
        return {
          tilt,
          x: grid.offsetLeft + card.offsetLeft,
          y: grid.offsetTop + card.offsetTop,
          w: card.offsetWidth,
          h: card.offsetHeight,
          rx: previous[i]?.rx ?? 0,
          ry: previous[i]?.ry ?? 0,
          glow: previous[i]?.glow ?? 0,
        };
      });

      const width = board.clientWidth + MARGIN * 2;
      const height = board.clientHeight + MARGIN * 2;
      ratio = Math.min(window.devicePixelRatio || 1, 2);
      surface.width = Math.round(width * ratio);
      surface.height = Math.round(height * ratio);

      const style = getComputedStyle(board);
      accent = style.getPropertyValue("--accent-rgb").trim() || accent;
      core = style.getPropertyValue("--bolt-core").trim() || core;
    };

    const add = (points: IPoint[], now: number, width = 1.9) =>
      bolts.push({ points, born: now, life: between(90, 170), width });

    const arc = (rect: IRect, now: number, length = between(0.2, 0.5)) =>
      add(createArc(rect, Math.random(), length), now);

    /* a bolt from one card to somewhere on the near side of another */
    const jump = (from: IRect, to: IRect, now: number, width?: number) => {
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
      add(createBolt(start, end), now, width);
    };

    const spawn = (now: number) => {
      lastSpawn = now;

      strikes = strikes.filter(({ until }) => now < until);
      strikes.forEach(({ a, b, from }) => {
        if (now < from || !items[a] || !items[b]) return;
        jump(items[a], items[b], now, 2.8);
        arc(items[a], now, between(0.4, 0.8));
        arc(items[b], now, between(0.4, 0.8));
      });

      const cursor = pointer;
      if (!cursor) return;

      const hovered = items.find((item) => contains(item, cursor));
      if (hovered) {
        /* like a plasma ball: from the cursor to the edge of its card */
        add(createBolt(cursor, pointOnOutline(hovered, Math.random())), now);
        if (Math.random() < 0.5) {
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

    const draw = (now: number) => {
      context.setTransform(1, 0, 0, 1, 0, 0);
      context.clearRect(0, 0, surface.width, surface.height);
      context.setTransform(ratio, 0, 0, ratio, MARGIN * ratio, MARGIN * ratio);
      context.lineJoin = "bevel";
      context.lineCap = "round";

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
    };

    const frame = (now: number) => {
      frameId = 0;

      /* by the clock, so cards move the same on a 120Hz or a busy screen */
      const elapsed = lastFrame ? Math.min(now - lastFrame, 100) : FRAME_MS;
      const ease = 1 - (1 - EASE) ** (elapsed / FRAME_MS);
      lastFrame = now;
      if (stale) measure();

      let moving = false;
      items.forEach((item) => {
        const middle = centerOf(item);
        const target = pointer
          ? tiltFor(pointer.x - middle.x, pointer.y - middle.y, item.w)
          : { x: 0, y: 0, glow: 0 };

        const rest =
          Math.abs(target.x - item.rx) +
          Math.abs(target.y - item.ry) +
          Math.abs(target.glow - item.glow);
        const { style } = item.tilt;

        if (rest < 0.02) {
          /* arrived: flat cards go back to the stylesheet */
          if (!target.glow && style.transform) {
            style.removeProperty("transform");
            style.removeProperty("--glare");
          }
          item.rx = target.x;
          item.ry = target.y;
          item.glow = target.glow;
          return;
        }

        moving = true;
        item.rx += (target.x - item.rx) * ease;
        item.ry += (target.y - item.ry) * ease;
        item.glow += (target.glow - item.glow) * ease;

        style.transform = `translateZ(${(item.glow * 14).toFixed(
          1
        )}px) rotateX(${item.rx.toFixed(2)}deg) rotateY(${item.ry.toFixed(2)}deg)`;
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
      });

      if ((pointer || strikes.length) && now - lastSpawn >= SPAWN_MS)
        spawn(now);
      bolts = bolts.filter(({ born, life }) => now - born < life);
      draw(now);

      if (moving || pointer || strikes.length || bolts.length) run();
      else lastFrame = 0;
    };

    const run = () => {
      if (!frameId) frameId = requestAnimationFrame(frame);
    };

    const handleMove = (event: PointerEvent) => {
      /* a finger has no hover: the board would be left tilted after a tap */
      if (event.pointerType === "touch") return;

      const { left, top } = board.getBoundingClientRect();
      if (!pointer) stale = true;
      pointer = { x: event.clientX - left, y: event.clientY - top };
      run();
    };

    const handleLeave = () => {
      pointer = null;
      run();
    };

    strike.current = ([a, b]) => {
      const now = performance.now();
      stale = true;
      strikes.push({
        a,
        b,
        from: now + MATCH_DELAY_MS,
        until: now + MATCH_DELAY_MS + MATCH_MS,
      });
      run();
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

    return () => {
      cancelAnimationFrame(frameId);
      observer?.disconnect();
      board.removeEventListener("pointermove", handleMove);
      board.removeEventListener("pointerleave", handleLeave);
      board.removeEventListener("pointercancel", handleLeave);
      strike.current = () => {};

      items.forEach(({ tilt }) => {
        tilt.style.removeProperty("transform");
        tilt.style.removeProperty("--glare");
      });
      context.setTransform(1, 0, 0, 1, 0, 0);
      context.clearRect(0, 0, surface.width, surface.height);
    };
  }, [wrapper, enabled]);

  /* strike the pair that has just been matched, not the ones already there */
  const key = matched.join();
  useEffect(() => {
    const before = known.current;
    known.current = matched;
    if (!before) return;

    const fresh = matched.filter((position) => !before.includes(position));
    if (fresh.length === 2) strike.current(fresh);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [key]);

  return canvas;
};
