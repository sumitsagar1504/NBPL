import Image from "next/image";
import Link from "next/link";
import {
  ArrowRight,
  CalendarDays,
  ChevronRight,
  MapPin,
  Radio,
  Feather,
  Trophy,
} from "lucide-react";
import {
  formatDate,
  rubberWinner,
  stageName,
  summary,
  type Data,
  type Encounter,
  type Row,
  type Team,
} from "@/lib/tournament";
import type { ReactNode } from "react";
export const links = [
  ["/", "Home"],
  ["/standings", "Points Table"],
  ["/teams", "Teams"],
  ["/fixtures", "Fixtures"],
  ["/results", "Results"],
  ["/live", "Live Scores"],
  ["/knockouts", "Knockouts"],
  ["/statistics", "Statistics"],
  ["/rules", "Rules"],
];
export function Brand({ data }: { data: Data }) {
  return (
    <Link className="brand" href="/">
      <Image
        unoptimized
        src={
          !data.settings.logo || data.settings.logo === "/nbpl.svg"
            ? "/nbpl-logo.png"
            : data.settings.logo
        }
        alt=""
        width="48"
        height="48"
      />
      <span>
        {data.settings.abbreviation}
        <small>Badminton Premier League</small>
      </span>
    </Link>
  );
}
export function Badge({ team, size = 38 }: { team?: Team; size?: number }) {
  return team?.logo ? (
    <Image
      unoptimized
      className="team-logo"
      src={team.logo}
      alt=""
      width={size}
      height={size}
    />
  ) : (
    <span
      className="logo-fallback"
      style={{ width: size, height: size, background: team?.color }}
    >
      {team?.short || "?"}
    </span>
  );
}
export function Section({
  title,
  link,
  action,
  children,
}: {
  title: string;
  link?: string;
  action?: string;
  children: ReactNode;
}) {
  return (
    <section className="section">
      <div className="section-heading">
        <h2>{title}</h2>
        {link && (
          <Link href={link}>
            {action || "View all"} <ArrowRight size={16} />
          </Link>
        )}
      </div>
      {children}
    </section>
  );
}
export function Empty({
  title,
  children,
}: {
  title: string;
  children?: ReactNode;
}) {
  return (
    <div className="empty">
      <Feather size={24} />
      <strong>{title}</strong>
      {children && <p>{children}</p>}
    </div>
  );
}
export function Table({
  rows,
  data,
  snapshot = false,
}: {
  rows: Row[];
  data: Data;
  snapshot?: boolean;
}) {
  return (
    <div className="table-wrap">
      <table className="standings">
        <thead>
          <tr>
            <th scope="col">#</th>
            <th scope="col">Team</th>
            <th scope="col" title="Played">
              P
            </th>
            <th scope="col" title="Won">
              W
            </th>
            <th scope="col" title="Lost">
              L
            </th>
            <th scope="col" title="League points">
              PTS
            </th>
            <th scope="col" title="Rally point difference">
              PD
            </th>
          </tr>
        </thead>
        <tbody>
          {rows.map((row, i) => {
            const rank = data.seeds.indexOf(row.team.id) + 1 || i + 1;
            return (
              <tr key={row.team.id} className={i === 3 ? "cutoff" : ""}>
                <td>
                  <span className={"rank rank-" + rank}>{rank}</span>
                </td>
                <th scope="row">
                  <Link href={"/teams/" + row.team.id}>
                    <Badge team={row.team} />
                    <span>{row.team.name}</span>
                  </Link>
                </th>
                <td>{row.played}</td>
                <td>{row.won}</td>
                <td>{row.lost}</td>
                <td className="points">{row.points}</td>
                <td
                  className={
                    row.difference > 0
                      ? "positive"
                      : row.difference < 0
                        ? "negative"
                        : ""
                  }
                >
                  {row.difference > 0 ? "+" : ""}
                  {row.difference}
                </td>
              </tr>
            );
          })}
        </tbody>
      </table>
      <div className="legend">
        <span className="legend-mark" />{" "}
        {snapshot
          ? "Historical qualification cutoff"
          : data.seeds.length
            ? "Confirmed semifinalists"
            : "Current qualification positions"}{" "}
        <span className="legend-detail">PD = rally point difference</span>
      </div>
    </div>
  );
}
export function MatchCard({ e, data }: { e: Encounter; data: Data }) {
  const a = data.teams.find((t) => t.id === e.a),
    b = data.teams.find((t) => t.id === e.b),
    result = summary(e.rubbers);
  const live = e.status === "live",
    complete = e.status === "complete",
    active = e.rubbers.find((r) => rubberWinner(r.score) === null);
  return (
    <Link className="match-card" href={"/matches/" + e.id}>
      <div className="match-meta">
        <span>
          {stageName[e.stage]} ·{" "}
          {e.stage === "league" ? "Round " + e.round : "#" + e.number}
        </span>
        <span className={live ? "live-tag" : "status-tag"}>
          {live && <Radio size={13} />} {complete ? "Final score" : e.status}
        </span>
      </div>
      <div
        className={
          result.winner === 0 && (complete || live)
            ? "match-team winner"
            : "match-team"
        }
      >
        <Badge team={a} />
        <strong>{a?.name}</strong>
        <b>{complete || live ? result.wins[0] : "–"}</b>
      </div>
      <div
        className={
          result.winner === 1 && (complete || live)
            ? "match-team winner"
            : "match-team"
        }
      >
        <Badge team={b} />
        <strong>{b?.name}</strong>
        <b>{complete || live ? result.wins[1] : "–"}</b>
      </div>
      <div className="match-footer">
        {live && active ? (
          <>
            <Radio size={15} />
            {active.category} · {active.score.join("–")}
          </>
        ) : (
          <>
            <CalendarDays size={15} />
            {e.date ? formatDate(e.date) : "Schedule to be confirmed"}
          </>
        )}
        <ChevronRight size={17} />
      </div>
    </Link>
  );
}
export function TeamGrid({ data, rows }: { data: Data; rows: Row[] }) {
  return (
    <div className="team-grid">
      {data.teams
        .filter((t) => t.active)
        .map((team) => {
          const rank = rows.findIndex((r) => r.team.id === team.id),
            row = rows[rank];
          return (
            <Link
              key={team.id}
              className="team-card"
              style={{ borderTopColor: team.color }}
              href={"/teams/" + team.id}
            >
              <Badge team={team} size={68} />
              <strong>{team.name}</strong>
              <small>
                {row?.played || 0} played · {row?.points || 0} pts
              </small>
            </Link>
          );
        })}
    </div>
  );
}
export function Bracket({ data }: { data: Data }) {
  const semis = data.encounters
      .filter((e) => e.stage === "semi")
      .sort((a, b) => a.number - b.number),
    final = data.encounters.find((e) => e.stage === "final");
  const fallback = (label: string, a: string, b: string) => (
    <div className="bracket-placeholder">
      <small>{label}</small>
      <strong>{a}</strong>
      <strong>{b}</strong>
    </div>
  );
  const champion =
    final?.status === "complete"
      ? data.teams.find(
          (t) =>
            t.id === (summary(final.rubbers).winner === 0 ? final.a : final.b),
        )
      : null;
  const runnerUp =
    champion && final
      ? data.teams.find(
          (t) => t.id === (champion.id === final.a ? final.b : final.a),
        )
      : null;
  return (
    <>
      <div className="bracket">
        <div className="semis">
          {[0, 1].map((i) => (
            <div key={i}>
              {semis[i] ? (
                <MatchCard e={semis[i]} data={data} />
              ) : (
                fallback(
                  "Semifinal " + (i + 1),
                  i ? "Rank 2" : "Rank 1",
                  i ? "Rank 3" : "Rank 4",
                )
              )}
            </div>
          ))}
        </div>
        <div className="bracket-line" />
        <div>
          {final ? (
            <MatchCard e={final} data={data} />
          ) : (
            fallback(
              "Grand Final",
              "Winner of semifinal 1",
              "Winner of semifinal 2",
            )
          )}
        </div>
      </div>
      {champion && (
        <div className="champion">
          <Trophy />
          <Badge team={champion} size={56} />
          <div>
            <strong>{champion.name} · Champions</strong>
            <p>Runner-up · {runnerUp?.name}</p>
          </div>
        </div>
      )}
    </>
  );
}
export function PageHeading({
  title,
  children,
}: {
  title: string;
  children?: ReactNode;
}) {
  return (
    <div className="page-hero">
      <div className="container">
        <div className="kicker">
          <MapPin size={14} /> Nalanda Badminton Premier League
        </div>
        <h1>{title}</h1>
        {children && <p>{children}</p>}
      </div>
    </div>
  );
}
