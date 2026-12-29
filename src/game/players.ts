import type { IGameState } from "./gameReducer";

export const MAX_PLAYERS = 4;
export const PLAYER_NAME_LENGTH = 12;

/* the colours themselves are in components/game/players/playerColors.scss */
export const PLAYER_COLORS = [
  "blue",
  "orange",
  "green",
  "pink",
  "purple",
  "teal",
] as const;
export type PlayerColorId = (typeof PLAYER_COLORS)[number];

/* with more players a miss stays up longer: everyone has to see it */
export const SHARED_MISMATCH_DELAY_MS = 1200;

export interface IPlayer {
  id: string;
  name: string;
  color: PlayerColorId;
}

/* what is saved of a player on this device */
export interface IPlayerSetup {
  name: string;
  color: PlayerColorId;
}

export interface IPlayerPreferences {
  /* 1 is a game played alone */
  playerCount: number;
  /* always one per seat, the seats above playerCount keep their names */
  players: IPlayerSetup[];
}

export const defaultPlayerName = (seat: number) => `Player ${seat + 1}`;

/* single spaces, nothing invisible, not too long and never empty */
export const cleanPlayerName = (value: unknown, seat: number): string => {
  if (typeof value !== "string") return defaultPlayerName(seat);
  const text = value
    .replace(/[\u0000-\u001f\u007f-\u009f\u200b-\u200f\u2028-\u202f]/g, " ")
    .replace(/\s+/g, " ")
    .trim();
  /* by character: half of an emoji is not a letter */
  const name = Array.from(text).slice(0, PLAYER_NAME_LENGTH).join("").trim();
  return name || defaultPlayerName(seat);
};

export const isPlayerColor = (value: unknown): value is PlayerColorId =>
  PLAYER_COLORS.some((color) => color === value);

/* the first colour of the palette that nobody has */
export const freeColor = (taken: readonly PlayerColorId[]): PlayerColorId =>
  PLAYER_COLORS.find((color) => !taken.includes(color)) ?? PLAYER_COLORS[0];

/* "Ann" next to another "Ann" becomes "Ann 2", within the length of a name */
export const uniqueName = (name: string, taken: readonly string[]): string => {
  const used = (candidate: string) =>
    taken.some((other) => other.toLowerCase() === candidate.toLowerCase());
  if (!used(name)) return name;

  /* a name nobody chose: the next free "Player 2", not "Player 1 2" */
  if (/^Player \d+$/i.test(name)) {
    for (let seat = 0; ; seat++) {
      if (!used(defaultPlayerName(seat))) return defaultPlayerName(seat);
    }
  }

  for (let n = 2; ; n++) {
    const suffix = ` ${n}`;
    const candidate =
      Array.from(name)
        .slice(0, PLAYER_NAME_LENGTH - suffix.length)
        .join("")
        .trim() + suffix;
    if (!used(candidate)) return candidate;
  }
};

export const defaultPlayerPreferences = (): IPlayerPreferences => ({
  playerCount: 1,
  players: Array.from({ length: MAX_PLAYERS }, (_, seat) => ({
    name: defaultPlayerName(seat),
    color: PLAYER_COLORS[seat],
  })),
});

/* localStorage can hold anything, and nothing at all before this was saved */
export const parsePlayerPreferences = (value: unknown): IPlayerPreferences => {
  const stored = (typeof value === "object" && value !== null ? value : {}) as {
    playerCount?: unknown;
    players?: unknown;
  };
  const list: unknown[] = Array.isArray(stored.players) ? stored.players : [];

  const players: IPlayerSetup[] = [];
  for (let seat = 0; seat < MAX_PLAYERS; seat++) {
    const entry = (
      typeof list[seat] === "object" && list[seat] !== null ? list[seat] : {}
    ) as { name?: unknown; color?: unknown };
    const taken = players.map(({ color }) => color);
    players.push({
      name: cleanPlayerName(entry.name, seat),
      /* two players never share a colour */
      color:
        isPlayerColor(entry.color) && !taken.includes(entry.color)
          ? entry.color
          : freeColor(taken),
    });
  }

  const count = stored.playerCount;
  const playerCount =
    typeof count === "number" &&
    Number.isInteger(count) &&
    count >= 1 &&
    count <= MAX_PLAYERS
      ? count
      : 1;
  return { playerCount, players };
};

/* the next colour of the palette that nobody else at the table has */
export const nextPlayerColor = (
  { playerCount, players }: IPlayerPreferences,
  seat: number
): PlayerColorId => {
  const taken = players
    .slice(0, playerCount)
    .filter((_, i) => i !== seat)
    .map(({ color }) => color);
  const from = PLAYER_COLORS.indexOf(players[seat].color);
  for (let step = 1; step < PLAYER_COLORS.length; step++) {
    const color = PLAYER_COLORS[(from + step) % PLAYER_COLORS.length];
    if (!taken.includes(color)) return color;
  }
  return players[seat].color;
};

/* a seat that is not playing may hold the colour: the two swap */
export const withPlayerColor = (
  players: IPlayerSetup[],
  seat: number,
  color: PlayerColorId
): IPlayerSetup[] =>
  players.map((player, i) =>
    i === seat
      ? { ...player, color }
      : player.color === color
        ? { ...player, color: players[seat].color }
        : player
  );

/* the players of a game on this device, in turn order */
export const playersFor = ({
  playerCount,
  players,
}: IPlayerPreferences): IPlayer[] =>
  players.slice(0, playerCount).map((player, seat) => ({
    id: `local-${seat + 1}`,
    ...player,
  }));

/* a game played alone has one seat */
export const SOLO_PLAYERS: IPlayer[] = playersFor(defaultPlayerPreferences());

export interface IRankedPlayer {
  seat: number;
  player: IPlayer;
  pairs: number;
  turns: number;
  /* the most matches in a row */
  bestStreak: number;
  /* 1 for the most pairs, players with the same pairs share a place */
  place: number;
}

type Scored = Pick<
  IGameState,
  "players" | "scores" | "playerTurns" | "playerStreaks"
>;

/* most pairs first, a tie keeps the turn order */
export const rankPlayers = ({
  players,
  scores,
  playerTurns,
  playerStreaks,
}: Scored): IRankedPlayer[] =>
  players
    .map((player, seat) => ({
      seat,
      player,
      pairs: scores[seat] ?? 0,
      turns: playerTurns[seat] ?? 0,
      bestStreak: playerStreaks[seat] ?? 0,
      place: 1 + scores.filter((pairs) => pairs > (scores[seat] ?? 0)).length,
    }))
    .sort((a, b) => a.place - b.place || a.seat - b.seat);

export const winnersOf = (state: Scored): IRankedPlayer[] =>
  rankPlayers(state).filter(({ place }) => place === 1);

/* "Ann", "Ann and Ben", "Ann, Ben and Cy" */
export const listNames = (names: readonly string[]): string =>
  names.length < 2
    ? names.join("")
    : `${names.slice(0, -1).join(", ")} and ${names[names.length - 1]}`;

/* the headline of a finished game with more than one player */
export const resultHeadline = (state: Scored): string => {
  const winners = winnersOf(state).map(({ player }) => player.name);
  return winners.length === 1
    ? `${winners[0]} wins`
    : `Tie: ${listNames(winners)} share the win`;
};
