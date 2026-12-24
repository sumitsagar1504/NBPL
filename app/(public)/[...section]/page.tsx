import Image from "next/image";
import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { CalendarDays, MapPin, Radio } from "lucide-react";
import { readPublic } from "@/lib/store";
import { historical } from "@/lib/seed";
import {
  type Data,
  type Encounter,
  type Row,
  compare,
  formatDate,
  leagueComplete,
  rubberWinner,
  stageName,
  standings,
  summary,
} from "@/lib/tournament";
import {
  Badge,
  Bracket,
  Empty,
  MatchCard,
  PageHeading,
  Section,
  Table,
  TeamGrid,
} from "@/components/ui";
import { Charts } from "@/components/charts";
import { ExportPanel } from "@/components/exports";

const titles: Record<string, string> = {
  standings: "Points Table",
  teams: "Teams",
  fixtures: "Fixtures",
  results: "Results",
  live: "Live Scores",
  knockouts: "Knockout Bracket",
  statistics: "Tournament Statistics",
  rules: "Tournament Rules",
  matches: "Encounter Scorecard",
};
type Props = {
  params: Promise<{ section: string[] }>;
  searchParams: Promise<Record<string, string | undefined>>;
};
export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const [page, id] = (await params).section;
  if (page === "teams" && id) {
    const team = (await readPublic()).teams.find((t) => t.id === id);
    if (team) return { title: team.name };
  }
  if (page === "matches" && id) {
    const data = await readPublic(),
      e = data.encounters.find((e) => e.id === id);
    if (e) {
      const name = [e.a, e.b]
        .map((id) => data.teams.find((t) => t.id === id)?.name)
        .join(" vs ");
      return {
        title: name,
        openGraph: {
          title: name + " | NBPL",
          description:
            stageName[e.stage] +
            " · " +
            e.status +
            (e.status === "complete"
              ? " · " + summary(e.rubbers).wins.join("–")
              : ""),
          images: ["/api/og?match=" + encodeURIComponent(e.id)],
        },
      };
    }
  }
  return { title: titles[page] || "Page unavailable" };
}
const rowCsv = (rows: Row[]) => [
  [
    "Rank",
    "Team",
    "Played",
    "Won",
    "Lost",
    "League Points",
    "Point Difference",
  ],
  ...rows.map((r, i) =>
    [i + 1, r.team.name, r.played, r.won, r.lost, r.points, r.difference].map(
      String,
    ),
  ),
];
const matchCsv = (data: Data, items: Encounter[]) => [
  [
    "Encounter",
    "Stage",
    "Round",
    "Team A",
    "Team B",
    "Date (IST)",
    "Venue",
    "Court",
    "Status",
    "Rubbers A",
    "Rubbers B",
  ],
  ...items.map((e) =>
    [
      e.number,
      stageName[e.stage],
      e.round,
      data.teams.find((t) => t.id === e.a)?.name,
      data.teams.find((t) => t.id === e.b)?.name,
      e.date ? formatDate(e.date) : "",
      e.venue || "",
      e.court || "",
      e.status,
      ...(e.status === "complete" || e.status === "live"
        ? summary(e.rubbers).wins
        : ["", ""]),
    ].map((x) => String(x ?? "")),
  ),
];
function Matches({
  items,
  data,
  empty,
}: {
  items: Encounter[];
  data: Data;
  empty: string;
}) {
  return items.length ? (
    <div className="match-grid">
      {items.map((e) => (
        <MatchCard key={e.id} e={e} data={data} />
      ))}
    </div>
  ) : (
    <Empty title={empty} />
  );
}
export default async function PublicPage({ params, searchParams }: Props) {
  const [page, id, ...rest] = (await params).section;
  if (
    !Object.hasOwn(titles, page) ||
    rest.length ||
    (id && page !== "teams" && page !== "matches") ||
    (!id && page === "matches")
  )
    notFound();
  const query = await searchParams,
    data = await readPublic(),
    baseRows = standings(data),
    rows = data.seeds.length
      ? [...baseRows].sort(
          (a, b) =>
            (data.seeds.indexOf(a.team.id) + 1 || 5) -
            (data.seeds.indexOf(b.team.id) + 1 || 5),
        )
      : baseRows;
  const complete = data.encounters
    .filter((e) => e.status === "complete")
    .sort((a, b) => (b.updated || "").localeCompare(a.updated || ""));
  const scheduled = data.encounters
    .filter((e) => e.status !== "complete" && e.status !== "live")
    .sort(
      (a, b) =>
        (a.date || "~").localeCompare(b.date || "~") || a.number - b.number,
    );
  const title = titles[page],
    exportProps = { logo: data.settings.logo, updated: data.updated };
  let content,
    heading = title,
    description: string | undefined;
  if (page === "standings") {
    const snapshot = query.snapshot === "historical",
      shown = snapshot ? historical : rows;
    description = snapshot
      ? "Historical standings snapshot · 15 encounters and 450 distributed league points."
      : "Official league standings, updated after encounters are published.";
    const competitiveTie =
      leagueComplete(data) &&
      !data.seeds.length &&
      rows
        .slice(0, 4)
        .some(
          (r, i) =>
            rows[i + 1] && !compare(r, rows[i + 1], data.settings.tieBreakers),
        );
    content = (
      <>
        <div className="toolbar">
          <Link
            className="button secondary"
            href={snapshot ? "/standings" : "/standings?snapshot=historical"}
          >
            {snapshot ? "Current standings" : "Historical snapshot"}
          </Link>
        </div>
        {competitiveTie && (
          <p className="notice">
            A competitive tie awaits administrator resolution before semifinal
            seeding.
          </p>
        )}
        <ExportPanel
          {...exportProps}
          updated={snapshot ? "" : data.updated}
          title={snapshot ? "Historical Standings" : title}
          csv={rowCsv(shown)}
        >
          <Table
            rows={shown}
            data={snapshot ? { ...data, seeds: [] } : data}
            snapshot={snapshot}
          />
        </ExportPanel>
      </>
    );
  } else if (page === "teams" && !id) {
    description =
      data.teams.filter((t) => t.active).length +
      " teams · Bihar Sharif, Nalanda";
    content = <TeamGrid data={data} rows={rows} />;
  } else if (page === "teams") {
    const team = data.teams.find((t) => t.id === id);
    if (!team) notFound();
    heading = team.name;
    const row = rows.find((r) => r.team.id === id),
      roster = data.players.filter((p) => p.team === id && p.active),
      past = complete.filter((e) => e.a === id || e.b === id);
    let running = 0;
    const history: { name: string; league: number }[] = [];
    for (const e of [...past].reverse())
      if (e.stage === "league") {
        running += summary(e.rubbers).points[e.a === id ? 0 : 1];
        history.push({ name: "R" + e.round, league: running });
      }
    const rivals = new Map<string, { played: number; won: number }>();
    for (const e of past) {
      const other = e.a === id ? e.b : e.a,
        previous = rivals.get(other) || { played: 0, won: 0 };
      previous.played++;
      previous.won += Number(
        (e.a === id ? 0 : 1) === summary(e.rubbers).winner,
      );
      rivals.set(other, previous);
    }
    content = (
      <>
        <div
          className="card admin-row"
          style={{ borderTop: "4px solid " + team.color }}
        >
          <Badge team={team} size={82} />
          <div>
            <h3>{team.name}</h3>
            <p>
              {row
                ? [
                    "Rank " + (rows.indexOf(row) + 1),
                    row.played + " played",
                    row.won + " won",
                    row.lost + " lost",
                    row.points + " pts",
                    row.difference + " PD",
                    row.percentage.toFixed(1) + "% wins",
                  ].join(" · ")
                : "Archived team"}
            </p>
            {row?.form.length ? (
              <p>Recent form · {row.form.slice(-5).join(" ")}</p>
            ) : null}
          </div>
        </div>
        <Section title="Roster">
          {roster.length ? (
            <ul className="card roster">
              {roster.map((p) => (
                <li key={p.id}>
                  {p.photo && (
                    <Image
                      unoptimized
                      src={p.photo}
                      alt=""
                      width="35"
                      height="35"
                    />
                  )}
                  {p.name}
                  {p.id === team.captain ? " · Captain" : ""}
                </li>
              ))}
            </ul>
          ) : (
            <Empty title="Roster to be announced" />
          )}
        </Section>
        <Section title="Upcoming Fixtures">
          <Matches
            data={data}
            items={scheduled.filter((e) => e.a === id || e.b === id)}
            empty="No upcoming fixtures"
          />
        </Section>
        <Section title="Results">
          <Matches data={data} items={past} empty="No published encounters" />
        </Section>
        {rivals.size > 0 && (
          <Section title="Head to Head">
            <div className="cards">
              {[...rivals].map(([opponent, r]) => (
                <div className="card" key={opponent}>
                  {data.teams.find((t) => t.id === opponent)?.name} · {r.won}{" "}
                  won, {r.played - r.won} lost
                </div>
              ))}
            </div>
          </Section>
        )}
        {history.length > 0 && row && (
          <Section title="Performance">
            <Charts
              scores={[
                {
                  name: team.short,
                  league: row.points,
                  win: row.percentage,
                  singles: row.singles,
                  doubles: row.doubles,
                },
              ]}
              history={history}
            />
          </Section>
        )}
      </>
    );
  } else if (page === "fixtures") {
    const calendar = query.view === "calendar",
      week = new Map<string, Encounter[]>();
    if (calendar)
      for (const e of scheduled) {
        const day = e.date
          ? new Intl.DateTimeFormat("en-CA", {
              timeZone: "Asia/Kolkata",
              dateStyle: "medium",
            }).format(new Date(e.date))
          : "Date to be confirmed";
        week.set(day, [...(week.get(day) || []), e]);
      }
    description = "All schedules are shown in India Standard Time.";
    content = (
      <>
        <div className="toolbar">
          <Link
            className="button secondary"
            href={calendar ? "/fixtures" : "/fixtures?view=calendar"}
          >
            {calendar ? "Round view" : "Calendar view"}
          </Link>
        </div>
        <ExportPanel
          {...exportProps}
          title={title}
          csv={matchCsv(data, scheduled)}
        >
          {!scheduled.length ? (
            <Empty title="Fixtures to be announced" />
          ) : calendar ? (
            <div className="calendar-grid">
              {[...week].map(([day, items]) => (
                <div className="card" key={day}>
                  <strong>{day}</strong>
                  {items.map((e) => (
                    <p key={e.id}>
                      <Link href={"/matches/" + e.id}>
                        {data.teams.find((t) => t.id === e.a)?.short} vs{" "}
                        {data.teams.find((t) => t.id === e.b)?.short}
                        {e.court ? " · Court " + e.court : ""}
                      </Link>
                    </p>
                  ))}
                </div>
              ))}
            </div>
          ) : (
            Array.from(new Set(scheduled.map((e) => e.round)))
              .sort((a, b) => a - b)
              .map((round) => (
                <div className="fixture-group" key={round}>
                  <h3>
                    {round <= 7
                      ? "Round " + round
                      : round === 8
                        ? "Semifinals"
                        : "Grand Final"}
                  </h3>
                  {data.byes[round - 1] && (
                    <p className="facts">
                      Bye ·{" "}
                      {
                        data.teams.find((t) => t.id === data.byes[round - 1])
                          ?.name
                      }
                    </p>
                  )}
                  <Matches
                    data={data}
                    items={scheduled.filter((e) => e.round === round)}
                    empty="No fixtures"
                  />
                </div>
              ))
          )}
        </ExportPanel>
      </>
    );
  } else if (page === "results") {
    content = (
      <ExportPanel
        {...exportProps}
        title={title}
        csv={matchCsv(data, complete)}
      >
        <Matches data={data} items={complete} empty="No results published" />
      </ExportPanel>
    );
  } else if (page === "live") {
    const live = data.encounters.filter((e) => e.status === "live");
    content = live.length ? (
      <div className="match-grid">
        {live.map((e) => {
          const active = e.rubbers.find((r) => rubberWinner(r.score) === null),
            result = summary(e.rubbers);
          return (
            <div key={e.id}>
              <MatchCard e={e} data={data} />
              <div className="card">
                <div className="facts">
                  {e.court && "Court " + e.court}{" "}
                  {e.started && " · " + formatDate(e.started)}
                </div>
                {active && (
                  <p>
                    {active.category} · {active.score.join("–")}
                    {active.players.flat().length > 0 &&
                      " · " +
                        active.players
                          .map((side) =>
                            side
                              .map(
                                (id) =>
                                  data.players.find((p) => p.id === id)?.name,
                              )
                              .join(" / "),
                          )
                          .join(" vs ")}
                  </p>
                )}
                <ul>
                  {e.rubbers.map((r) => (
                    <li key={r.category}>
                      {r.category} ·{" "}
                      {rubberWinner(r.score) !== null
                        ? r.score.join("–")
                        : r === active
                          ? "Live"
                          : "Upcoming"}
                    </li>
                  ))}
                </ul>
                {e.stage === "league" && (
                  <p>Provisional league points · {result.points.join("–")}</p>
                )}
                {e.updated && <p>Updated {formatDate(e.updated)} IST</p>}
              </div>
            </div>
          );
        })}
      </div>
    ) : (
      <Empty title="No encounters live">
        Live scores appear when an administrator starts an encounter.
      </Empty>
    );
  } else if (page === "matches") {
    const e = data.encounters.find((m) => m.id === id);
    if (!e) notFound();
    const a = data.teams.find((t) => t.id === e.a),
      b = data.teams.find((t) => t.id === e.b),
      result = summary(e.rubbers),
      visible = e.status === "live" || e.status === "complete";
    heading = stageName[e.stage] + " Scorecard";
    description =
      (e.stage === "league" ? "Round " + e.round : "Encounter " + e.number) +
      " · " +
      e.status;
    const csv = [
      ["Rubber", a?.name || "Team A", b?.name || "Team B", "Winner"],
      ...e.rubbers.map((r) => {
        const w = rubberWinner(r.score);
        return [
          r.category,
          visible ? String(r.score[0]) : "",
          visible ? String(r.score[1]) : "",
          w === null ? "" : (w === 0 ? a?.name : b?.name) || "",
        ];
      }),
    ];
    content = (
      <ExportPanel
        {...exportProps}
        title={(a?.name || "Team A") + " vs " + (b?.name || "Team B")}
        csv={csv}
      >
        <div className="detail-score">
          <div>
            <Badge team={a} size={73} />
            <strong>{a?.name}</strong>
          </div>
          <b>{visible ? result.wins.join(" – ") : "vs"}</b>
          <div>
            <Badge team={b} size={73} />
            <strong>{b?.name}</strong>
          </div>
        </div>
        <div className="facts">
          <span>
            <CalendarDays size={14} />
            {e.date ? formatDate(e.date) + " IST" : "Schedule to be confirmed"}
          </span>
          {e.venue && (
            <span>
              <MapPin size={14} />
              {e.venue}
            </span>
          )}
          {e.court && <span>Court {e.court}</span>}
          {e.status === "live" && (
            <span>
              <Radio size={14} />
              Live
            </span>
          )}
        </div>
        <div className="table-wrap">
          <table className="scorecard">
            <thead>
              <tr>
                <th>Rubber</th>
                <th>Team A players</th>
                <th>Team A</th>
                <th>Team B</th>
                <th>Team B players</th>
                <th>Winner</th>
              </tr>
            </thead>
            <tbody>
              {e.rubbers.map((r) => {
                const w = rubberWinner(r.score),
                  playerText = (side: number) =>
                    r.players[side]
                      .map((id) => data.players.find((p) => p.id === id)?.name)
                      .filter(Boolean)
                      .join(" / ") || "—";
                return (
                  <tr key={r.category}>
                    <th>{r.category}</th>
                    <td>{playerText(0)}</td>
                    <td className={w === 0 ? "winning" : ""}>
                      {visible ? r.score[0] : "—"}
                    </td>
                    <td className={w === 1 ? "winning" : ""}>
                      {visible ? r.score[1] : "—"}
                    </td>
                    <td>{playerText(1)}</td>
                    <td>{w === null ? "—" : w === 0 ? a?.short : b?.short}</td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
        {visible && (
          <div className="facts">
            <span>Rally points · {result.rallies.join("–")}</span>
            <span>
              Point difference · {result.rallies[0] - result.rallies[1]} /{" "}
              {result.rallies[1] - result.rallies[0]}
            </span>
            {e.stage === "league" && (
              <span>
                {e.status === "live"
                  ? "Provisional league points"
                  : "League points"}{" "}
                · {result.points.join("–")}
              </span>
            )}
            {e.status === "complete" && (
              <span>Winner · {result.winner === 0 ? a?.name : b?.name}</span>
            )}
          </div>
        )}
      </ExportPanel>
    );
  } else if (page === "knockouts") {
    description = "The top four league teams advance to the semifinals.";
    content = (
      <ExportPanel
        {...exportProps}
        title={title}
        csv={matchCsv(
          data,
          data.encounters.filter((e) => e.stage !== "league"),
        )}
      >
        <Bracket data={data} />
      </ExportPanel>
    );
  } else if (page === "statistics") {
    const stats: [
      string,
      keyof Pick<
        Row,
        | "won"
        | "points"
        | "difference"
        | "percentage"
        | "rubberWins"
        | "singles"
        | "doubles"
        | "for"
        | "against"
      >,
    ][] = [
      ["Most encounter wins", "won"],
      ["Highest league points", "points"],
      ["Best point difference", "difference"],
      ["Highest win percentage", "percentage"],
      ["Most rubber wins", "rubberWins"],
      ["Best singles performance", "singles"],
      ["Best doubles performance", "doubles"],
      ["Most rally points scored", "for"],
      ["Fewest rally points conceded", "against"],
    ];
    const played = rows.filter((r) => r.played),
      big = complete.reduce<Encounter | undefined>(
        (best, e) =>
          !best ||
          Math.abs(summary(e.rubbers).wins[0] - summary(e.rubbers).wins[1]) >
            Math.abs(
              summary(best.rubbers).wins[0] - summary(best.rubbers).wins[1],
            )
            ? e
            : best,
        undefined,
      );
    const closest = complete
      .flatMap((e) => e.rubbers.map((r) => ({ e, r })))
      .sort(
        (a, b) =>
          Math.abs(a.r.score[0] - a.r.score[1]) -
          Math.abs(b.r.score[0] - b.r.score[1]),
      )[0];
    const playerWins = new Map<string, number>();
    for (const e of complete)
      for (const r of e.rubbers) {
        const w = rubberWinner(r.score);
        if (w !== null)
          for (const id of r.players[w])
            playerWins.set(id, (playerWins.get(id) || 0) + 1);
      }
    content = (
      <ExportPanel {...exportProps} title={title} csv={rowCsv(rows)}>
        <div className="cards">
          <div className="card">
            <h3>{complete.length} of 24 completed</h3>
            <p>
              {((complete.length / 24) * 100).toFixed(1)}% tournament completion
            </p>
          </div>
          {big && (
            <div className="card">
              <h3>Biggest encounter victory</h3>
              <Link href={"/matches/" + big.id}>
                Encounter {big.number} · {summary(big.rubbers).wins.join("–")}
              </Link>
            </div>
          )}
          {closest && (
            <div className="card">
              <h3>Closest completed rubber</h3>
              <Link href={"/matches/" + closest.e.id}>
                {closest.r.category} · {closest.r.score.join("–")}
              </Link>
            </div>
          )}
          {stats.map(([label, key]) => {
            const sorted = [...played].sort((a, b) =>
              key === "against" ? a[key] - b[key] : b[key] - a[key],
            );
            const value = sorted[0]?.[key];
            return (
              <div className="card" key={key}>
                <h3>{label}</h3>
                <p>
                  {value === undefined
                    ? "Awaiting results"
                    : sorted
                        .filter((r) => r[key] === value)
                        .map((r) => r.team.name)
                        .join(", ") +
                      " · " +
                      (key === "percentage" ? value.toFixed(1) + "%" : value)}
                </p>
              </div>
            );
          })}
        </div>
        {played.length > 0 && (
          <Charts
            scores={rows.map((r) => ({
              name: r.team.short,
              league: r.points,
              win: Math.round(r.percentage * 10) / 10,
              singles: r.singles,
              doubles: r.doubles,
            }))}
          />
        )}
        <Section title="Player Rubber Wins">
          {playerWins.size > 0 ? (
            <ul className="card roster">
              {[...playerWins]
                .sort((a, b) => b[1] - a[1])
                .map(([id, count]) => (
                  <li key={id}>
                    {data.players.find((p) => p.id === id)?.name} · {count} wins
                  </li>
                ))}
            </ul>
          ) : (
            <Empty title="Player statistics await roster assignments" />
          )}
        </Section>
      </ExportPanel>
    );
  } else {
    content = (
      <div className="rules">
        {[
          [
            "League format",
            "Seven teams play a single round robin. Each team plays six league encounters and has one bye. The top four qualify for the semifinals.",
          ],
          [
            "Team encounters",
            "An encounter consists of three doubles and two singles rubbers. All five must be played. A team wins the encounter by taking at least three rubbers.",
          ],
          [
            "Scoring a rubber",
            "Each rubber is one game to 15 rally points, with a two-point winning margin. At 14–14, play continues until one side leads by two. There is no cap.",
          ],
          [
            "League points",
            "A rubber win earns five league points. Winning the encounter earns five more. A 3–2 result awards 20 and 10 league points. A 4–1 awards 25 and 5. A 5–0 awards 30 and 0.",
          ],
          [
            "Ranking and qualification",
            "Teams rank by " +
              data.settings.tieBreakers
                .map(
                  (key) =>
                    ({
                      points: "league points",
                      difference: "rally point difference",
                      won: "encounter wins",
                      rubberWins: "rubber wins",
                    })[key],
                )
                .join(", ") +
              ". A competitive tie affecting the bracket requires a recorded administrator decision.",
          ],
          [
            "Knockout stage",
            "Rank 1 plays Rank 4 and Rank 2 plays Rank 3. The semifinal winners meet in the Grand Final. Knockout results do not award league points.",
          ],
          ...(data.settings.rules
            ? [["Additional tournament rules", data.settings.rules]]
            : []),
        ].map(([title, copy]) => (
          <article key={title} className="card">
            <h2>{title}</h2>
            <p>{copy}</p>
          </article>
        ))}
      </div>
    );
  }
  return (
    <>
      <PageHeading title={heading}>{description}</PageHeading>
      <div className="container page-body">{content}</div>
    </>
  );
}
