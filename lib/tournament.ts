export const categories = [
  "Doubles 1",
  "Doubles 2",
  "Doubles 3",
  "Singles 1",
  "Singles 2",
] as const;
export type Stage = "league" | "semi" | "final";
export type Status =
  | "scheduled"
  | "postponed"
  | "cancelled"
  | "live"
  | "complete";
export type Score = [number, number];
export type Team = {
  id: string;
  name: string;
  short: string;
  color: string;
  accent: string;
  logo: string;
  active: boolean;
  captain?: string;
};
export type Player = {
  id: string;
  team: string;
  name: string;
  photo?: string;
  active: boolean;
};
export type Rubber = {
  category: (typeof categories)[number];
  score: Score;
  players: [string[], string[]];
};
export type Encounter = {
  id: string;
  a: string;
  b: string;
  stage: Stage;
  round: number;
  number: number;
  status: Status;
  rubbers: Rubber[];
  version: number;
  date?: string;
  venue?: string;
  court?: string;
  updated?: string;
  started?: string;
};
export type Announcement = {
  id: string;
  title: string;
  body: string;
  published: boolean;
  pinned: boolean;
  expires?: string;
};
export type TieKey = "points" | "difference" | "won" | "rubberWins";
export type Settings = {
  name: string;
  abbreviation: string;
  season: string;
  venue: string;
  location: string;
  start: string;
  end: string;
  organizer: string;
  contact: string;
  social: string;
  logo: string;
  sponsor: string;
  rules: string;
  status: "upcoming" | "active" | "complete" | "archived";
  tieBreakers: TieKey[];
};
export type Adjustment = { team: string; amount: number; reason: string };
export type Data = {
  settings: Settings;
  teams: Team[];
  players: Player[];
  encounters: Encounter[];
  announcements: Announcement[];
  adjustments: Adjustment[];
  seeds: string[];
  byes: string[];
  updated: string;
};
export type Audit = {
  action: string;
  at: string;
  reason?: string;
  before?: unknown;
  after?: unknown;
};
export type Row = {
  team: Team;
  played: number;
  won: number;
  lost: number;
  points: number;
  difference: number;
  for: number;
  against: number;
  rubberWins: number;
  rubberLosses: number;
  singles: number;
  doubles: number;
  percentage: number;
  form: string[];
};
export const tieKeys: TieKey[] = ["points", "difference", "won", "rubberWins"];
export const emptyRubbers = (): Rubber[] =>
  categories.map((category) => ({
    category,
    score: [0, 0],
    players: [[], []],
  }));
export function rubberWinner([a, b]: Score): 0 | 1 | null {
  if (![a, b].every((n) => Number.isSafeInteger(n) && n >= 0)) return null;
  const high = Math.max(a, b),
    low = Math.min(a, b);
  return (high === 15 && low <= 13) || (low >= 14 && high - low === 2)
    ? a > b
      ? 0
      : 1
    : null;
}
export function playableScore([a, b]: Score) {
  return (
    [a, b].every((n) => Number.isSafeInteger(n) && n >= 0) &&
    (rubberWinner([a, b]) !== null ||
      Math.max(a, b) < 15 ||
      (Math.min(a, b) >= 14 && Math.abs(a - b) <= 1))
  );
}
export function summary(rubbers: Rubber[]) {
  const wins: Score = [0, 0],
    rallies: Score = [0, 0];
  for (const { score } of rubbers) {
    const winner = rubberWinner(score);
    if (winner !== null) wins[winner]++;
    rallies[0] += score[0];
    rallies[1] += score[1];
  }
  const winner = wins[0] >= 3 ? 0 : wins[1] >= 3 ? 1 : null;
  const points: Score = [
    wins[0] * 5 + (winner === 0 ? 5 : 0),
    wins[1] * 5 + (winner === 1 ? 5 : 0),
  ];
  return {
    wins,
    rallies,
    winner,
    points,
    complete: rubbers.length === 5 && wins[0] + wins[1] === 5,
  };
}
export function newEncounter(
  a: string,
  b: string,
  stage: Stage,
  round: number,
  number: number,
): Encounter {
  return {
    id: crypto.randomUUID(),
    a,
    b,
    stage,
    round,
    number,
    status: "scheduled",
    rubbers: emptyRubbers(),
    version: 0,
  };
}
export const pairing = (a: string, b: string) => [a, b].sort().join("/");
export function fixtures(ids: string[]) {
  if (ids.length !== 7 || new Set(ids).size !== 7)
    throw Error("Exactly seven distinct active teams are required.");
  const seats = [...ids, ""],
    encounters: Encounter[] = [],
    byes: string[] = [];
  for (let round = 1; round <= 7; round++) {
    for (let i = 0; i < 4; i++) {
      const a = seats[i],
        b = seats[7 - i];
      if (a && b)
        encounters.push(
          newEncounter(
            round % 2 ? a : b,
            round % 2 ? b : a,
            "league",
            round,
            encounters.length + 1,
          ),
        );
      else byes.push(a || b);
    }
    seats.splice(1, 0, seats.pop()!);
  }
  return { encounters, byes };
}
export function standings(data: Data): Row[] {
  const rows = new Map(
    data.teams.map((team) => [
      team.id,
      {
        team,
        played: 0,
        won: 0,
        lost: 0,
        points: 0,
        difference: 0,
        for: 0,
        against: 0,
        rubberWins: 0,
        rubberLosses: 0,
        singles: 0,
        doubles: 0,
        percentage: 0,
        form: [],
      } as Row,
    ]),
  );
  const league = data.encounters
    .filter((e) => e.stage === "league" && e.status === "complete")
    .sort((a, b) => (a.updated || "").localeCompare(b.updated || ""));
  for (const e of league) {
    const result = summary(e.rubbers);
    if (!result.complete) continue;
    [e.a, e.b].forEach((id, i) => {
      const row = rows.get(id);
      if (!row) return;
      const won = result.winner === i;
      row.played++;
      row.won += Number(won);
      row.lost += Number(!won);
      row.points += result.points[i];
      row.for += result.rallies[i];
      row.against += result.rallies[1 - i];
      row.rubberWins += result.wins[i];
      row.rubberLosses += result.wins[1 - i];
      row.form.push(won ? "W" : "L");
      for (const rubber of e.rubbers)
        if (rubberWinner(rubber.score) === i) {
          if (rubber.category.startsWith("Singles")) row.singles++;
          else row.doubles++;
        }
    });
  }
  for (const adjustment of data.adjustments) {
    const row = rows.get(adjustment.team);
    if (row) row.points += adjustment.amount;
  }
  return [...rows.values()]
    .filter((row) => row.team.active || row.played)
    .map((row) => ({
      ...row,
      difference: row.for - row.against,
      percentage: row.played ? (row.won / row.played) * 100 : 0,
    }))
    .sort(
      (a, b) =>
        compare(a, b, data.settings.tieBreakers) ||
        a.team.name.localeCompare(b.team.name),
    );
}
export function compare(a: Row, b: Row, keys: TieKey[]) {
  for (const key of keys) if (a[key] !== b[key]) return b[key] - a[key];
  return 0;
}
export const formatDate = (value: string) =>
  new Intl.DateTimeFormat("en-IN", {
    dateStyle: "medium",
    timeStyle: "short",
    timeZone: "Asia/Kolkata",
  }).format(new Date(value));
export const stageName = {
  league: "League stage",
  semi: "Semifinal",
  final: "Grand Final",
};
export const leagueComplete = (data: Data) =>
  new Set(
    data.encounters
      .filter(
        (e) =>
          e.stage === "league" &&
          e.status === "complete" &&
          summary(e.rubbers).complete,
      )
      .map((e) => pairing(e.a, e.b)),
  ).size === 21;
