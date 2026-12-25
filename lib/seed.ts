import { type Data, type Row, type Team, tieKeys } from "./tournament";
const meta = [
  ["gabbar", "Gabbar Gladiators", "GAB", "#d93a46", "#191c29"],
  ["bhallal", "Bhallal Braves", "BHA", "#254bc7", "#ffc755"],
  ["pushpa", "Pushpa Pirates", "PUS", "#de732f", "#252027"],
  ["kancha", "Kancha Kings", "KAN", "#7246ba", "#f5c45c"],
  ["mogambo", "Mogambo Monsters", "MOG", "#258665", "#142834"],
  ["adheera", "Adheera Avengers", "ADH", "#913347", "#b7c6d5"],
  ["shaakal", "Shaakal Soldiers", "SHA", "#283f82", "#edc044"],
];
export const teams: Team[] = meta.map(([id, name, short, color, accent]) => ({
  id,
  name,
  short,
  color,
  accent,
  logo: "/teams/" + id + ".svg",
  active: true,
}));
export const seed: Data = {
  teams,
  players: [],
  encounters: [],
  announcements: [],
  adjustments: [],
  seeds: [],
  byes: [],
  updated: "",
  settings: {
    name: "Nalanda Badminton Premier League",
    abbreviation: "NBPL",
    season: "Season 01",
    venue: "",
    location: "Bihar Sharif, Nalanda, Bihar",
    start: "",
    end: "",
    organizer: "",
    contact: "",
    social: "",
    logo: "/nbpl-logo.png",
    sponsor: "",
    rules: "",
    status: "upcoming",
    tieBreakers: tieKeys,
  },
};
const reference = [
  [5, 4, 1, 90, 0],
  [5, 3, 2, 85, 71],
  [4, 3, 1, 75, 126],
  [4, 2, 2, 65, 8],
  [4, 2, 2, 65, -2],
  [4, 0, 4, 35, -68],
  [4, 1, 3, 35, -135],
];
export const historical: Row[] = teams.map((team, i) => {
  const [played, won, lost, points, difference] = reference[i];
  return {
    team,
    played,
    won,
    lost,
    points,
    difference,
    for: 0,
    against: 0,
    rubberWins: 0,
    rubberLosses: 0,
    singles: 0,
    doubles: 0,
    percentage: (won / played) * 100,
    form: [],
  };
});
