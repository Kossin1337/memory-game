import React, { KeyboardEvent, useMemo, useRef, useState } from "react";

import {
  ACHIEVEMENTS,
  CATEGORIES,
  CategoryId,
  IAchievement,
  evaluate,
  faceOf,
  rarityTitle,
} from "../../../../game/achievements";
import { dayKey, formatDay } from "../../../../game/days";
import { AWARDS_TOTAL, awardsPaid } from "../../../../game/rewards";

import { Sparks } from "../../wallet/Sparks";
import { useWalletContext } from "../../wallet/WalletContext";
import { AchievementIcon } from "../AchievementIcon";
import { AwardBadge } from "../AwardBadge";

import { IPanel } from "./types";

import "./Achievements.scss";

type Choice = CategoryId | "all";

const SHOWN = [
  { id: "all", title: "All" },
  { id: "unlocked", title: "Unlocked" },
  { id: "locked", title: "Locked" },
] as const;

type Shown = (typeof SHOWN)[number]["id"];

const LEGENDARY = ACHIEVEMENTS.filter(({ rarity }) => rarity === "legendary");

const share = (value: number, of: number): string =>
  `${of ? Math.min(100, (value / of) * 100) : 0}%`;

const Achievements = ({ statistics }: IPanel) => {
  const { wallet, ready } = useWalletContext();
  const [category, setCategory] = useState<Choice>("all");
  const [shown, setShown] = useState<Shown>("all");
  const categories = useRef<HTMLDivElement>(null);

  const { unlocked, progress } = useMemo(
    () => evaluate(statistics, undefined, ready ? wallet : undefined),
    [statistics, wallet, ready]
  );
  const done = (id: string) => unlocked.includes(id);
  const count = (list: readonly IAchievement[]) =>
    list.filter(({ id }) => done(id)).length;

  const choices: { id: Choice; title: string; list: IAchievement[] }[] = [
    { id: "all", title: "All", list: [...ACHIEVEMENTS] },
    ...CATEGORIES.map(({ id, title }) => ({
      id,
      title,
      list: ACHIEVEMENTS.filter((achievement) => achievement.category === id),
    })),
  ];

  /* arrows move between the categories, Tab goes on to the awards */
  const handleKey = (e: KeyboardEvent) => {
    const index = choices.findIndex(({ id }) => id === category);
    const next =
      e.key === "ArrowRight" || e.key === "ArrowDown"
        ? index + 1
        : e.key === "ArrowLeft" || e.key === "ArrowUp"
          ? index - 1
          : e.key === "Home"
            ? 0
            : e.key === "End"
              ? choices.length - 1
              : null;
    if (next === null) return;

    e.preventDefault();
    const { id } = choices[(next + choices.length) % choices.length];
    setCategory(id);
    const tab = categories.current?.querySelector<HTMLElement>(
      `#award-category-${id}`
    );
    tab?.focus();
    tab?.scrollIntoView({ block: "nearest", inline: "nearest" });
  };

  const unlockedAt = (id: string): number => statistics.achievements[id] ?? 0;

  const unlockedOn = (id: string): string => {
    const day = dayKey(unlockedAt(id) || NaN);
    /* earned by old numbers, before anybody kept the date */
    return day === null ? "Unlocked" : `Unlocked ${formatDay(day)}`;
  };

  const visible = (list: readonly IAchievement[]): IAchievement[] => {
    const kept = list.filter(({ id }) =>
      shown === "all" ? true : (shown === "unlocked") === done(id)
    );
    /* what was unlocked last comes first */
    return shown === "unlocked"
      ? [...kept].sort((a, b) => unlockedAt(b.id) - unlockedAt(a.id))
      : kept;
  };

  /* unlocked: one list by time. Otherwise the categories, each with a title */
  const groups =
    shown === "unlocked" || category !== "all"
      ? choices.filter(({ id }) => id === category)
      : choices.filter(({ id }) => id !== "all");
  const sections = groups
    .map((group) => ({ ...group, awards: visible(group.list) }))
    .filter(({ awards }) => awards.length > 0);

  const chosen = choices.find(({ id }) => id === category) ?? choices[0];

  return (
    <div className="awards">
      <ul className="awards-summary">
        <li className="awards-total">
          <span className="total-label">Unlocked</span>
          <span className="total-value">
            <strong>{unlocked.length}</strong> / {ACHIEVEMENTS.length}
          </span>
          <span className="meter-track" aria-hidden="true">
            <span
              className="meter-bar"
              style={{ width: share(unlocked.length, ACHIEVEMENTS.length) }}
            />
          </span>
        </li>
        <li className="awards-total">
          <span className="total-label">
            Sparks<span className="wide"> from awards</span>
          </span>
          <span className="total-value">
            <strong>
              <Sparks amount={awardsPaid(wallet)} />
            </strong>
            <span className="total-of">
              {" "}
              of {AWARDS_TOTAL.toLocaleString("en-US")}
            </span>
          </span>
        </li>
        <li className="awards-total legendary">
          <span className="foil-inside">
            <span className="total-label">Legendary</span>
            <span className="total-value">
              <strong>{count(LEGENDARY)}</strong> / {LEGENDARY.length}
            </span>
          </span>
        </li>
      </ul>

      <div className="awards-layout">
        <div
          ref={categories}
          className="award-categories"
          role="tablist"
          aria-label="Award categories"
          onKeyDown={handleKey}
        >
          {choices.map(({ id, title, list }) => (
            <button
              type="button"
              key={id}
              id={`award-category-${id}`}
              className="award-category unstyled-button"
              role="tab"
              aria-selected={id === category}
              aria-controls="award-list"
              tabIndex={id === category ? 0 : -1}
              onClick={() => setCategory(id)}
            >
              <AchievementIcon
                name={
                  CATEGORIES.find((entry) => entry.id === id)?.icon ?? "trophy"
                }
              />
              <span className="category-title">{title}</span>
              <span className="category-count">
                {count(list)}
                <span aria-hidden="true">/</span>
                <span className="visually-hidden"> of </span>
                {list.length}
              </span>
              <span className="category-meter" aria-hidden="true">
                <span style={{ width: share(count(list), list.length) }} />
              </span>
            </button>
          ))}
        </div>

        <div className="awards-main">
          <div className="award-filters" role="group" aria-label="Show">
            {SHOWN.map(({ id, title }) => (
              <button
                type="button"
                key={id}
                className="award-filter unstyled-button"
                aria-pressed={id === shown}
                onClick={() => setShown(id)}
              >
                {title}
              </button>
            ))}
          </div>

          <div
            id="award-list"
            className="achievements"
            role="tabpanel"
            aria-label={`${chosen.title} awards`}
          >
            {sections.map(({ id, title, list, awards }) => (
              <section className="award-group" key={id}>
                <h3>
                  {title}
                  <span className="group-count">
                    {count(list)} / {list.length}
                  </span>
                </h3>
                <ul>
                  {awards.map((achievement) => {
                    const { id: awardId, rarity, reward, secret } = achievement;
                    const unlockedNow = done(awardId);
                    const hidden = secret && !unlockedNow;
                    const face = faceOf(achievement, unlockedNow);
                    const { value, target } = progress[awardId];

                    return (
                      <li
                        className={`achievement ${rarity} ${
                          unlockedNow ? "unlocked" : "locked"
                        } ${secret ? "secret" : ""}`}
                        /* a secret keeps even its name to itself */
                        data-award={hidden ? undefined : awardId}
                        key={awardId}
                      >
                        <div className="foil-inside">
                          <AwardBadge
                            icon={face.icon}
                            rarity={rarity}
                            locked={!unlockedNow}
                          />
                          <span className="achievement-text">
                            <span className="achievement-head">
                              <span className="achievement-title">
                                {face.title}
                              </span>
                              <span className="achievement-rarity">
                                {rarityTitle(rarity)}
                              </span>
                            </span>
                            <span className="achievement-description">
                              {face.description}
                            </span>
                            <span className="achievement-foot">
                              {unlockedNow ? (
                                <span className="achievement-state">
                                  {unlockedOn(awardId)}
                                </span>
                              ) : !hidden && target > 1 ? (
                                <span className="achievement-progress">
                                  <span
                                    className="meter-track"
                                    aria-hidden="true"
                                  >
                                    <span
                                      className="meter-bar"
                                      style={{ width: share(value, target) }}
                                    />
                                  </span>
                                  <span className="achievement-state">
                                    {value.toLocaleString("en-US")} /{" "}
                                    {target.toLocaleString("en-US")}
                                  </span>
                                </span>
                              ) : (
                                <span className="achievement-state">
                                  {hidden ? "Secret" : "Locked"}
                                </span>
                              )}
                              <Sparks amount={reward} gain={unlockedNow} />
                            </span>
                          </span>
                        </div>
                      </li>
                    );
                  })}
                </ul>
              </section>
            ))}
            {sections.length === 0 && (
              <p className="awards-none">
                {shown === "unlocked"
                  ? "Nothing unlocked here yet."
                  : "Everything here is unlocked."}
              </p>
            )}
          </div>
        </div>
      </div>
    </div>
  );
};

export default Achievements;
