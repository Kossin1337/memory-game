import React, {
  KeyboardEvent,
  useCallback,
  useEffect,
  useLayoutEffect,
  useRef,
  useState,
} from "react";
import Image from "next/image";

import {
  DECKS,
  DIFFICULTIES,
  DeckId,
  DifficultyId,
  pairsFor,
} from "../../../game/config";
import { itemState } from "../../../game/ownership";
import { IShopItem, SHOP_ITEMS, ShopKind, itemId } from "../../../game/shop";
import { SPELLS } from "../../../game/spells";
import { useReducedMotion } from "../../../hooks/useReducedMotion";
import { play } from "../../sound/engine";
import ModalTemplate from "../modal/ModalTemplate";
import { Sparks } from "../wallet/Sparks";
import { SpellIcon } from "../wallet/SpellIcon";
import { useWalletContext } from "../wallet/WalletContext";

import BoardDiagram from "./BoardDiagram";
import DeckFan from "./DeckFan";
import Offer from "./Offer";
import { BackIcon, LookIcon } from "./icons";
import SpellTiers from "./SpellTiers";
import { OPEN_SHOP_EVENT, shopTarget } from "./openShop";
import { useCount } from "./useCount";

import "./Shop.scss";

const TABS: readonly { kind: ShopKind; title: string }[] = [
  { kind: "deck", title: "Decks" },
  { kind: "board", title: "Boards" },
  { kind: "spell", title: "Spells" },
];

/* how long the item the shop was opened for stands out */
const SPOT_MS = 1600;

const domId = (id: string) => `shop-item-${id.replace(":", "-")}`;

const find = (kind: ShopKind, ref: string): IShopItem =>
  SHOP_ITEMS.find((item) => item.id === itemId(kind, ref)) ?? SHOP_ITEMS[0];

interface INotice {
  id: number;
  text: string;
  /* ask: the question of a pending purchase, gone when that is */
  tone: "good" | "bad" | "plain" | "ask";
}

interface IShop {
  /* what is being played: marked in the shop */
  difficultyId: DifficultyId;
  deckId: DeckId;
  /* deals a game with a board or a deck that is owned */
  onPlayBoard: (id: DifficultyId) => void;
  onPlayDeck: (id: DeckId) => void;
}

/*
 * Where sparks are spent: decks, boards and spells. It opens itself when
 * somebody asks for it with openShop, see openShop.ts.
 */
const Shop = ({ difficultyId, deckId, onPlayBoard, onPlayDeck }: IShop) => {
  const { wallet, buy, owns } = useWalletContext();
  const reducedMotion = useReducedMotion();

  const [open, setOpen] = useState(false);
  const [tab, setTab] = useState<ShopKind>("deck");
  /* the deck whose cards are all laid out, in place of the list of decks */
  const [inside, setInside] = useState<DeckId | null>(null);
  /* the deck that was looked into: its picture gets the focus back */
  const [left, setLeft] = useState<DeckId | null>(null);
  /* the item to bring into view once the dialog is there */
  const [target, setTarget] = useState<string | null>(null);
  const [spot, setSpot] = useState<string | null>(null);
  /* the item whose Buy was pressed: the next press on it pays */
  const [pending, setPending] = useState<string | null>(null);
  const [bought, setBought] = useState<string | null>(null);
  const [refused, setRefused] = useState<string | null>(null);
  const [notice, setNotice] = useState<INotice | null>(null);
  const root = useRef<HTMLDivElement>(null);
  const tabs = useRef<HTMLDivElement>(null);

  const balance = useCount(wallet.sparks, open && !reducedMotion);

  const say = (text: string, tone: INotice["tone"]) =>
    setNotice((last) => ({ id: (last?.id ?? 0) + 1, text, tone }));

  /* takes a pending purchase back, and the question that came with it */
  const cancel = useCallback(() => {
    setPending(null);
    setNotice((last) => (last?.tone === "ask" ? null : last));
  }, []);

  useEffect(() => {
    const handleOpen = (event: Event) => {
      const { kind, item } = shopTarget((event as CustomEvent).detail);
      if (kind) setTab(kind);
      setInside(null);
      setTarget(item);
      setOpen(true);
    };
    window.addEventListener(OPEN_SHOP_EVENT, handleOpen);
    return () => window.removeEventListener(OPEN_SHOP_EVENT, handleOpen);
  }, []);

  /* a closed shop forgets what was going on in it */
  useEffect(() => {
    if (open) return;
    setPending(null);
    setBought(null);
    setRefused(null);
    setNotice(null);
    setSpot(null);
    setInside(null);
    setLeft(null);
  }, [open]);

  /* into a deck: its cards from the top, the way back in focus */
  useLayoutEffect(() => {
    if (inside === null) return;
    const scroller = root.current?.closest<HTMLElement>(".modal-body");
    if (scroller) scroller.scrollTop = 0;
    root.current
      ?.querySelector<HTMLElement>(".gallery-back")
      ?.focus({ preventScroll: true });
  }, [inside]);

  /* and out of it: back where the player was */
  useLayoutEffect(() => {
    if (left === null || inside !== null) return;
    const look = document
      .getElementById(domId(itemId("deck", left)))
      ?.querySelector<HTMLElement>(".deck-look");
    look?.scrollIntoView({ block: "center" });
    look?.focus({ preventScroll: true });
    setLeft(null);
  }, [left, inside]);

  /* the item the shop was opened for: in view, in focus and lit up */
  useEffect(() => {
    if (!open || target === null) return;

    const element = document.getElementById(domId(target));
    const scroller = element?.closest<HTMLElement>(".modal-body");
    if (element && scroller) {
      const box = element.getBoundingClientRect();
      const frame = scroller.getBoundingClientRect();
      const header = root.current?.querySelector(".shop-top");
      const covered = header ? header.getBoundingClientRect().height : 0;
      const room = frame.height - covered - box.height;
      scroller.scrollTop +=
        box.top - frame.top - covered - Math.max(8, room / 2);

      const action = element.querySelector<HTMLElement>(".item-action");
      (action ?? element).focus({ preventScroll: true });
    }
    setSpot(target);
    setTarget(null);
  }, [open, target]);

  useEffect(() => {
    if (spot === null) return;
    const timeout = setTimeout(() => setSpot(null), SPOT_MS);
    return () => clearTimeout(timeout);
  }, [spot]);

  /* a press anywhere else takes the pending purchase back */
  useEffect(() => {
    if (pending === null) return;
    const handleDown = (event: PointerEvent) => {
      const button = (event.target as Element | null)?.closest?.(
        "[data-confirm]"
      );
      if (!button) cancel();
    };
    document.addEventListener("pointerdown", handleDown, true);
    return () => document.removeEventListener("pointerdown", handleDown, true);
  }, [pending, cancel]);

  /* an item that turns into "owned" under the focus keeps the focus */
  useEffect(() => {
    if (bought === null) return;
    const dialog = root.current?.closest(".modal-content");
    if (dialog && !dialog.contains(document.activeElement)) {
      document.getElementById(domId(bought))?.focus({ preventScroll: true });
    }
  }, [bought]);

  const close = () => {
    /* Escape on a pending purchase takes it back, the shop stays */
    if (pending !== null && document.activeElement?.matches("[data-confirm]")) {
      setPending(null);
      say("Nothing was bought.", "plain");
      return;
    }
    setOpen(false);
  };

  const select = (kind: ShopKind) => {
    setTab(kind);
    setInside(null);
    cancel();
    const scroller = root.current?.closest<HTMLElement>(".modal-body");
    if (scroller) scroller.scrollTop = 0;
  };

  /* arrows move between the tabs, Tab goes on to the items */
  const handleTabKey = (e: KeyboardEvent) => {
    const index = TABS.findIndex(({ kind }) => kind === tab);
    const next =
      e.key === "ArrowRight"
        ? index + 1
        : e.key === "ArrowLeft"
          ? index - 1
          : e.key === "Home"
            ? 0
            : e.key === "End"
              ? TABS.length - 1
              : null;
    if (next === null) return;

    e.preventDefault();
    const { kind } = TABS[(next + TABS.length) % TABS.length];
    select(kind);
    tabs.current?.querySelector<HTMLElement>(`#shop-tab-${kind}`)?.focus();
  };

  const offer = (item: IShopItem, onPlay?: () => void) => ({
    item,
    state: itemState(item, wallet.sparks, owns),
    confirming: pending === item.id,
    onBuy: () => {
      setPending(item.id);
      setBought(null);
      say(`Press Confirm to pay ${item.price} sparks for ${item.name}.`, "ask");
    },
    onConfirm: () => {
      setPending(null);
      const purchase = buy(item.id);
      if (purchase.ok) {
        play("achievement");
        setBought(item.id);
        say(
          item.kind === "spell"
            ? `${item.name} is yours. Cast it on a big board.`
            : `${item.name} is yours.`,
          "good"
        );
      } else if (purchase.reason === "owned") {
        say(`${item.name} is yours already.`, "plain");
      } else {
        play("blip");
        say(`${item.name} could not be bought.`, "bad");
      }
    },
    onCancel: cancel,
    onRefuse: () => {
      play("blip");
      setRefused(item.id);
      const missing = item.price - wallet.sparks;
      say(
        `Not enough sparks: ${item.name} takes ${missing.toLocaleString(
          "en-US"
        )} more.`,
        "bad"
      );
    },
    onPlay: onPlay
      ? () => {
          setOpen(false);
          onPlay();
        }
      : undefined,
  });

  const itemClass = (item: IShopItem, current = false) =>
    [
      "shop-item",
      item.kind,
      itemState(item, wallet.sparks, owns).state,
      current ? "current" : "",
      item.kind === "deck" && inside === item.ref ? "inside" : "",
      spot === item.id ? "spot" : "",
      bought === item.id ? "bought" : "",
      refused === item.id ? "refused" : "",
    ]
      .filter(Boolean)
      .join(" ");

  const itemProps = (item: IShopItem, current = false) => ({
    id: domId(item.id),
    className: itemClass(item, current),
    tabIndex: -1,
    "aria-labelledby": `${domId(item.id)}-name`,
    onAnimationEnd: () => setRefused((id) => (id === item.id ? null : id)),
  });

  /* a wallet that buys nothing must not look broken: say where sparks are */
  const locked = SHOP_ITEMS.filter(({ id }) => !owns(id));
  const hint =
    locked.length === 0
      ? "Everything in the shop is yours."
      : locked.every(({ price }) => price > wallet.sparks)
        ? "Sparks come from awards, finished games and the daily challenge."
        : "";

  return (
    <ModalTemplate label="Shop" isOpen={open} onClose={close}>
      <div ref={root} className="shop">
        <div className="shop-top">
          <h2 className="shop-header">Shop</h2>
          <p className="shop-balance">
            <span className="shop-balance-label">You have</span>
            <Sparks amount={balance} />
          </p>
        </div>

        <div
          ref={tabs}
          className="shop-tabs"
          role="tablist"
          aria-label="Shop"
          onKeyDown={handleTabKey}
        >
          {TABS.map(({ kind, title }) => (
            <button
              type="button"
              key={kind}
              id={`shop-tab-${kind}`}
              className="shop-tab unstyled-button"
              role="tab"
              aria-selected={kind === tab}
              aria-controls="shop-panel"
              tabIndex={kind === tab ? 0 : -1}
              onClick={() => select(kind)}
            >
              {title}
            </button>
          ))}
        </div>

        <p
          className={`shop-notice ${notice?.tone ?? "plain"}`}
          role="status"
          aria-live="polite"
        >
          {notice ? <span key={notice.id}>{notice.text}</span> : hint}
        </p>

        <div
          id="shop-panel"
          className={`shop-panel ${tab}`}
          role="tabpanel"
          aria-labelledby={`shop-tab-${tab}`}
        >
          {tab === "deck" && inside === null && (
            <ul className="shop-items">
              {DECKS.map(({ id, images }) => {
                const item = find("deck", id);
                return (
                  <li key={id} {...itemProps(item, id === deckId)}>
                    <button
                      type="button"
                      className="deck-look unstyled-button"
                      aria-label={`See all ${images.length} cards of ${item.name}`}
                      onClick={() => {
                        cancel();
                        setInside(id);
                      }}
                    >
                      <DeckFan images={images} />
                      <span className="look-mark">
                        <LookIcon />
                      </span>
                    </button>
                    <div className="item-text">
                      <h3 id={`${domId(item.id)}-name`} className="item-name">
                        {item.name}
                      </h3>
                      <p className="item-facts">{images.length} cards</p>
                      {id === deckId && <p className="item-current">In play</p>}
                    </div>
                    <Offer {...offer(item, () => onPlayDeck(id))} />
                  </li>
                );
              })}
            </ul>
          )}

          {tab === "deck" &&
            inside !== null &&
            DECKS.filter(({ id }) => id === inside).map(({ id, images }) => {
              const item = find("deck", id);
              return (
                <section key={id} {...itemProps(item, id === deckId)}>
                  <div className="gallery-top">
                    <button
                      type="button"
                      className="gallery-back unstyled-button"
                      onClick={() => {
                        cancel();
                        setLeft(id);
                        setInside(null);
                      }}
                    >
                      <BackIcon />
                      All decks
                    </button>
                    <div className="item-text">
                      <h3 id={`${domId(item.id)}-name`} className="item-name">
                        {item.name}
                      </h3>
                      <p className="item-facts">
                        {images.length} cards
                        {id === deckId && " · in play"}
                      </p>
                    </div>
                  </div>
                  <ul
                    className="gallery-cards"
                    aria-label={`The cards of ${item.name}`}
                  >
                    {images.map((src) => (
                      <li key={src}>
                        <Image
                          className="gallery-card"
                          src={src}
                          width={120}
                          height={120}
                          alt=""
                        />
                      </li>
                    ))}
                  </ul>
                  <Offer {...offer(item, () => onPlayDeck(id))} />
                </section>
              );
            })}

          {tab === "board" && (
            <>
              <p className="shop-intro">
                Big boards borrow cards from the other decks and come with
                spells.
              </p>
              <ul className="shop-items">
                {DIFFICULTIES.map((board) => {
                  const { id, rows, cols, spells } = board;
                  const item = find("board", id);
                  return (
                    <li key={id} {...itemProps(item, id === difficultyId)}>
                      <span className={`board-picture ${id}`}>
                        <BoardDiagram rows={rows} cols={cols} />
                      </span>
                      <div className="item-text">
                        <h3 id={`${domId(item.id)}-name`} className="item-name">
                          {item.name}
                        </h3>
                        <p className="item-facts">
                          {rows}x{cols} · {pairsFor(board)} pairs
                        </p>
                        {id === difficultyId && (
                          <p className="item-current">In play</p>
                        )}
                        {spells && (
                          <p className="item-spells">
                            <SpellIcon id="nova" />
                            Spells
                          </p>
                        )}
                      </div>
                      <Offer {...offer(item, () => onPlayBoard(id))} />
                    </li>
                  );
                })}
              </ul>
            </>
          )}

          {tab === "spell" && (
            <>
              <p className="shop-intro">
                Spells are cast on the big boards, with the mana that pairs
                give. A spell evolves by being cast, not with sparks.
              </p>
              <ul className="shop-items">
                {SPELLS.map((spell) => {
                  const item = find("spell", spell.id);
                  return (
                    <li key={spell.id} {...itemProps(item)}>
                      <span className="spell-picture">
                        <SpellIcon id={spell.id} />
                      </span>
                      <div className="item-text">
                        <h3 id={`${domId(item.id)}-name`} className="item-name">
                          {item.name}
                        </h3>
                        <p className="item-facts">
                          {spell.cost} mana ·{" "}
                          {spell.target === "card"
                            ? "cast on a card"
                            : "cast at once"}
                        </p>
                        <p className="item-summary">{spell.summary}</p>
                      </div>
                      <SpellTiers
                        spell={spell}
                        casts={wallet.casts[spell.id] ?? 0}
                        owned={owns(item.id)}
                      />
                      <Offer {...offer(item)} />
                    </li>
                  );
                })}
              </ul>
            </>
          )}
        </div>
      </div>
    </ModalTemplate>
  );
};

export default Shop;
