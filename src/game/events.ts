import { IGameState } from "./gameReducer";
import { SpellId, SpellTier } from "./spells";

/*
 * What happened between two states of a game. Sound, effects and anything else
 * that reacts to the game can listen to these and leave the reducer alone.
 * Positions are indexes into the cards.
 */
export type GameEvent =
  | { type: "deal"; cards: number }
  | { type: "flip"; position: number }
  /*
   * player: the seat that scored, only in a game with more than one player.
   * spell: the pair was not turned but found by this spell.
   */
  | {
      type: "match";
      positions: number[];
      streak: number;
      player?: number;
      spell?: SpellId;
    }
  | { type: "miss"; positions: number[] }
  /* a miss that a ward took: it is told instead of the miss */
  | { type: "forgiven"; positions: number[]; player: number; left: number }
  /*
   * A spell was cast. target: the card it was cast on, positions: the cards
   * it shows or lights up, found: the pairs it found, the target's first.
   */
  | {
      type: "cast";
      spell: SpellId;
      tier: SpellTier;
      player: number;
      target?: number;
      positions: number[];
      found: number[][];
    }
  /* the cards a spell has shown have turned back */
  | { type: "conceal"; positions: number[] }
  /* a seat has more mana than before */
  | { type: "mana"; player: number; mana: number; gained: number }
  /* the two cards of a miss have turned back */
  | { type: "hide" }
  | { type: "win"; turns: number; timeMs: number }
  /* it is this seat's turn now, never told in a game played alone */
  | { type: "turn"; player: number };

export const eventsBetween = (
  previous: IGameState,
  next: IGameState
): GameEvent[] => {
  const shared = next.players.length > 1;
  const turn: GameEvent[] = [{ type: "turn", player: next.current }];
  if (next.gameId !== previous.gameId) {
    return [
      { type: "deal", cards: next.cards.length },
      ...(shared ? turn : []),
    ];
  }
  const passed = shared && next.current !== previous.current;
  const magic = spellEvents(previous, next);
  if (next.cards === previous.cards && next.picked === previous.picked) {
    return [...magic.before, ...magic.after, ...(passed ? turn : [])];
  }

  const events: GameEvent[] = [...magic.before];
  const position = (id: string) => next.cards.findIndex((c) => c.id === id);
  const wasUp = (id: string) =>
    previous.picked.includes(id) ||
    previous.cards.some((card) => card.id === id && card.matched);

  if (
    previous.picked.length === 2 &&
    previous.picked.some((id) => !next.picked.includes(id))
  ) {
    events.push({ type: "hide" });
  }

  const matched = next.cards
    .filter(({ id, matched }) => matched && !wasMatched(previous, id))
    .map(({ id }) => id);
  /* a card that was face up is never turned again, only turned back */
  const struck = magic.cast?.found.flat() ?? [];
  const turned = [...next.picked, ...matched]
    .filter((id) => !wasUp(id))
    .filter((id) => !struck.includes(position(id)));
  turned.forEach((id) => events.push({ type: "flip", position: position(id) }));

  if (magic.cast?.found.length) {
    /* every pair a spell finds is a match of its own */
    magic.cast.found.forEach((positions) =>
      events.push({
        type: "match",
        positions,
        streak: next.streak,
        ...(shared ? { player: previous.current } : {}),
        spell: magic.cast?.spell,
      })
    );
  } else if (matched.length === 2) {
    events.push({
      type: "match",
      positions: matched.map(position),
      streak: next.streak,
      ...(shared ? { player: previous.current } : {}),
    });
  } else if (next.picked.length === 2 && next.picked !== previous.picked) {
    const forgiven =
      (next.spells?.forgiven ?? 0) > (previous.spells?.forgiven ?? 0);
    events.push(
      forgiven
        ? {
            type: "forgiven",
            positions: next.picked.map(position),
            player: next.current,
            left: next.spells?.wards[next.current] ?? 0,
          }
        : { type: "miss", positions: next.picked.map(position) }
    );
  }
  events.push(...magic.after);

  if (next.finishedAt !== null && previous.finishedAt === null) {
    events.push({
      type: "win",
      turns: next.turns,
      timeMs: next.finishedAt - (next.startedAt ?? next.finishedAt),
    });
  }
  if (passed) events.push(...turn);
  return events;
};

const wasMatched = (state: IGameState, id: string) =>
  state.cards.some((card) => card.id === id && card.matched);

type CastEvent = Extract<GameEvent, { type: "cast" }>;

/* what the spells did: told around what the cards did */
const spellEvents = (
  previous: IGameState,
  next: IGameState
): { before: GameEvent[]; after: GameEvent[]; cast: CastEvent | null } => {
  const now = next.spells;
  const was = previous.spells;
  if (!now || !was) return { before: [], after: [], cast: null };

  const position = (id: string) => next.cards.findIndex((c) => c.id === id);
  const before: GameEvent[] = [];
  const after: GameEvent[] = [];
  let cast: CastEvent | null = null;

  if (was.reveal && !now.reveal) {
    before.push({ type: "conceal", positions: was.reveal.ids.map(position) });
  }
  if (now.count > was.count && now.last) {
    const { spell, tier, player, target, shown, found } = now.last;
    const pairs: number[][] = [];
    for (let i = 0; i + 1 < found.length; i += 2) {
      pairs.push([position(found[i]), position(found[i + 1])]);
    }
    cast = {
      type: "cast",
      spell,
      tier,
      player,
      ...(target === null ? {} : { target: position(target) }),
      positions: shown.map(position),
      found: pairs,
    };
    before.push(cast);
  }
  now.mana.forEach((mana, player) => {
    const gained = mana - (was.mana[player] ?? mana);
    if (gained > 0) after.push({ type: "mana", player, mana, gained });
  });
  return { before, after, cast };
};
