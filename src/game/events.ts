import { IGameState } from "./gameReducer";

/*
 * What happened between two states of a game. Sound, effects and anything else
 * that reacts to the game can listen to these and leave the reducer alone.
 * Positions are indexes into the cards.
 */
export type GameEvent =
  | { type: "deal"; cards: number }
  | { type: "flip"; position: number }
  /* player: the seat that scored, only in a game with more than one player */
  | { type: "match"; positions: number[]; streak: number; player?: number }
  | { type: "miss"; positions: number[] }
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
  if (next.cards === previous.cards && next.picked === previous.picked) {
    return passed ? turn : [];
  }

  const events: GameEvent[] = [];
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
  const turned = [...next.picked, ...matched].filter((id) => !wasUp(id));
  turned.forEach((id) => events.push({ type: "flip", position: position(id) }));

  if (matched.length === 2) {
    events.push({
      type: "match",
      positions: matched.map(position),
      streak: next.streak,
      ...(shared ? { player: previous.current } : {}),
    });
  } else if (next.picked.length === 2 && next.picked !== previous.picked) {
    events.push({ type: "miss", positions: next.picked.map(position) });
  }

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
