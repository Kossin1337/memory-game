import React, {
  KeyboardEvent,
  PointerEvent,
  useEffect,
  useRef,
  useState,
} from "react";

import {
  IHistoryEntry,
  accuracyOf,
  boardLabel,
  formatPercent,
} from "../../../../game/statistics";

import "./AccuracyChart.scss";

interface IAccuracyChart {
  /* oldest first */
  games: IHistoryEntry[];
}

const HEIGHT = 190;
const MARGIN = { top: 16, right: 62, bottom: 24, left: 38 };
/* the axis opens and closes on a multiple of this many percent */
const TICK_STEP = 20;
/* dots closer together than this would run into each other */
const DOT_SPACING = 14;

const shareOf = ({ turns, misses }: IHistoryEntry): number =>
  accuracyOf(turns - misses, turns) ?? 0;

const shortDate = (at: number): string =>
  new Date(at).toLocaleDateString(undefined, {
    day: "numeric",
    month: "short",
  });

/*
 * The share of turns that found a pair, game after game. It is the one number
 * that can be compared between boards of different sizes.
 */
const AccuracyChart = ({ games }: IAccuracyChart) => {
  const box = useRef<HTMLDivElement>(null);
  const [width, setWidth] = useState<number>(560);
  const [active, setActive] = useState<number | null>(null);

  useEffect(() => {
    const element = box.current;
    if (!element || typeof ResizeObserver === "undefined") return;

    const observer = new ResizeObserver(() => setWidth(element.clientWidth));
    observer.observe(element);
    return () => observer.disconnect();
  }, []);

  const count = games.length;
  const shares = games.map(shareOf);
  const average = shares.reduce((sum, share) => sum + share, 0) / count;

  const plot = {
    left: MARGIN.left,
    right: Math.max(MARGIN.left + 40, width - MARGIN.right),
    top: MARGIN.top,
    bottom: HEIGHT - MARGIN.bottom,
  };
  const step = count > 1 ? (plot.right - plot.left) / (count - 1) : 0;
  const x = (index: number) =>
    count > 1 ? plot.left + index * step : (plot.left + plot.right) / 2;
  /* the axis is cut to where the games are: they differ by a few percent */
  const low = Math.max(
    0,
    Math.floor((Math.min(...shares) * 100 - 2) / TICK_STEP) * TICK_STEP
  );
  const high = Math.min(
    100,
    Math.ceil((Math.max(...shares) * 100 + 2) / TICK_STEP) * TICK_STEP
  );
  const ticks = [low, (low + high) / 2, high].map((tick) => tick / 100);
  const y = (share: number) =>
    plot.bottom -
    ((share * 100 - low) / (high - low)) * (plot.bottom - plot.top);

  const line = shares
    .map(
      (share, i) => `${i ? "L" : "M"}${x(i).toFixed(1)} ${y(share).toFixed(1)}`
    )
    .join("");
  const nearest = (e: PointerEvent<SVGRectElement>) => {
    const { left } = e.currentTarget.getBoundingClientRect();
    const index = step ? Math.round((e.clientX - left - 12) / step) : 0;
    setActive(Math.min(count - 1, Math.max(0, index)));
  };

  /* the arrows walk through the games, starting at the newest */
  const handleKey = (e: KeyboardEvent) => {
    const from = active ?? count;
    const next =
      e.key === "ArrowLeft"
        ? from - 1
        : e.key === "ArrowRight"
          ? from + 1
          : e.key === "Home"
            ? 0
            : e.key === "End"
              ? count - 1
              : null;
    if (next === null) return;

    e.preventDefault();
    setActive(Math.min(count - 1, Math.max(0, next)));
  };

  const shown = active === null ? null : games[active];
  const dots = step === 0 || step >= DOT_SPACING;
  const last = count - 1;

  return (
    <div
      ref={box}
      className="accuracy-chart"
      role="group"
      tabIndex={0}
      aria-label={`Accuracy of the last ${count} games, oldest first: ${formatPercent(
        average
      )} on average. The arrow keys read one game at a time, the table below has them all.`}
      onKeyDown={handleKey}
      onBlur={() => setActive(null)}
    >
      <p className="chart-readout" aria-live="polite">
        {shown && active !== null ? (
          <>
            <strong>{formatPercent(shares[active])}</strong>
            {` · ${shown.turns} turns · ${boardLabel(shown.difficultyId)} · ${shortDate(
              shown.at
            )}`}
          </>
        ) : (
          <>
            <strong>{formatPercent(average)}</strong>
            {` on average over the last ${count} ${count === 1 ? "game" : "games"}`}
          </>
        )}
      </p>
      <svg width={width} height={HEIGHT} aria-hidden="true">
        {ticks.map((tick) => (
          <g key={tick}>
            <line
              className="chart-grid"
              x1={plot.left}
              x2={plot.right}
              y1={y(tick)}
              y2={y(tick)}
            />
            <text className="chart-tick" x={plot.left - 8} y={y(tick) + 4}>
              {formatPercent(tick)}
            </text>
          </g>
        ))}

        <line
          className="chart-average"
          x1={plot.left}
          x2={plot.right}
          y1={y(average)}
          y2={y(average)}
        />
        <text
          className="chart-average-label"
          x={plot.right + 6}
          y={y(average) + 4}
        >
          avg {formatPercent(average)}
        </text>
        <path className="chart-line" d={line} />

        {shares.map((share, i) =>
          (dots || i === last) && i !== active ? (
            <circle
              className="chart-dot"
              key={games[i].at + ":" + i}
              cx={x(i)}
              cy={y(share)}
              r={i === last ? 4.5 : 3.5}
            />
          ) : null
        )}

        {active !== null && (
          <>
            <line
              className="chart-crosshair"
              x1={x(active)}
              x2={x(active)}
              y1={plot.top}
              y2={plot.bottom}
            />
            <circle
              className="chart-dot active"
              cx={x(active)}
              cy={y(shares[active])}
              r={5.5}
            />
          </>
        )}

        <text className="chart-axis" x={plot.left} y={HEIGHT - 6}>
          {shortDate(games[0].at)}
        </text>
        {count > 1 && (
          <text className="chart-axis end" x={plot.right} y={HEIGHT - 6}>
            latest
          </text>
        )}

        {/* wider than the plot, so the first and the last game are easy to hit */}
        <rect
          className="chart-hit"
          x={plot.left - 12}
          y={0}
          width={plot.right - plot.left + 24}
          height={HEIGHT}
          onPointerMove={nearest}
          onPointerDown={nearest}
          onPointerLeave={(e) => {
            if (e.pointerType === "mouse") setActive(null);
          }}
        />
      </svg>
    </div>
  );
};

export default AccuracyChart;
