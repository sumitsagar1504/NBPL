import Image from "next/image";
import { HeroContent } from "@/components/hero-content";
import Link from "next/link";
import {
  ArrowDown,
  ArrowRight,
  CalendarDays,
  ChartNoAxesColumnIncreasing,
  Flag,
  MapPin,
  Radio,
  Feather,
  Trophy,
  Users,
} from "lucide-react";
import { readPublic } from "@/lib/store";
import { standings } from "@/lib/tournament";
import {
  Bracket,
  Empty,
  MatchCard,
  Section,
  Table,
  TeamGrid,
} from "@/components/ui";
export default async function Home() {
  const data = await readPublic(),
    rows = standings(data);
  const live = data.encounters.filter((e) => e.status === "live"),
    completed = data.encounters.filter((e) => e.status === "complete");
  const upcoming = data.encounters
    .filter((e) => e.status === "scheduled")
    .sort(
      (a, b) =>
        (a.date || "~").localeCompare(b.date || "~") || a.number - b.number,
    );
  const news = [...data.announcements].sort(
    (a, b) => Number(b.pinned) - Number(a.pinned),
  );
  const { settings } = data;
  const title = settings.name === "Nalanda Badminton Premier League";
  return (
    <>
      {news.length > 0 && (
        <div className="news">
          <div className="container">
            <Flag size={16} />
            <strong>{news[0].title}</strong>
            <a href="#announcements">
              Updates <ArrowRight size={14} />
            </a>
          </div>
        </div>
      )}
      <section className="hero">
        <div className="container hero-inner">
          <div className="hero-art" aria-hidden="true" />
          <HeroContent>
            <div className="kicker">
              <span /> {settings.season} <i /> Bihar Sharif, Bihar
            </div>
            <h1>
              {title ? (
                <>
                  <span>Nalanda</span>
                  <span>Badminton</span>
                  <em>Premier League</em>
                </>
              ) : (
                settings.name
              )}
            </h1>
            <p>
              Official home of the Nalanda Badminton Premier League. Follow
              every fixture, rally score and road to the final.
            </p>
            {(settings.start || settings.venue) && (
              <p className="hero-date">
                <MapPin size={15} />{" "}
                {[settings.venue, settings.start, settings.end]
                  .filter(Boolean)
                  .join(" · ")}
              </p>
            )}
            <div className="hero-actions">
              <Link className="button primary" href="/standings">
                View Points Table <ArrowRight size={18} />
              </Link>
              <Link className="button outline" href="/fixtures">
                <CalendarDays size={17} /> View Fixtures
              </Link>
              {live.length > 0 && (
                <Link className="button outline" href="/live">
                  <Radio size={17} /> Live Scores
                </Link>
              )}
            </div>
          </HeroContent>
          <a
            href="#tournament"
            aria-label="Explore tournament"
            className="hero-down"
          >
            <ArrowDown size={19} />
          </a>
        </div>
      </section>
      <div id="tournament" className="stats-strip">
        <div className="container stat-grid">
          {[
            [Users, data.teams.filter((t) => t.active).length, "Teams"],
            [CalendarDays, 21, "League Encounters"],
            [ChartNoAxesColumnIncreasing, 24, "Total Encounters"],
            [Feather, 120, "Individual Matches"],
            [Trophy, 1, "Champion"],
          ].map(([Icon, value, label]) => {
            const Stat = Icon as typeof Users;
            return (
              <div className="stat" key={String(label)}>
                <span className="stat-icon">
                  <Stat size={21} />
                </span>
                <div>
                  <strong>{String(value)}</strong>
                  <small>{String(label)}</small>
                </div>
              </div>
            );
          })}
        </div>
      </div>
      <div className="container home-body">
        <div className="home-grid">
          <Section
            title="Points Table"
            link="/standings"
            action="Full standings"
          >
            <Table data={data} rows={rows} />
          </Section>
          <aside className="home-side">
            <Section title="Live Scores" link="/live">
              {live.length ? (
                <div className="match-grid single">
                  {live.map((e) => (
                    <MatchCard key={e.id} e={e} data={data} />
                  ))}
                </div>
              ) : (
                <Empty title="No encounters live">
                  Live scores appear here when play begins.
                </Empty>
              )}
            </Section>
            <Section title="Tournament Progress">
              <div className="progress-card">
                <div>
                  <strong>
                    {completed.length}
                    <small> / 24</small>
                  </strong>
                  <span>Encounters complete</span>
                </div>
                <progress max={24} value={completed.length} />
                <p>
                  {completed.filter((e) => e.stage === "league").length} of 21
                  league encounters complete
                </p>
              </div>
            </Section>
          </aside>
        </div>
        <Section title="Upcoming Fixtures" link="/fixtures">
          {upcoming.length ? (
            <div className="match-grid">
              {upcoming.slice(0, 3).map((e) => (
                <MatchCard key={e.id} e={e} data={data} />
              ))}
            </div>
          ) : (
            <Empty title="Fixtures to be announced" />
          )}
        </Section>
        <Section title="Recent Results" link="/results">
          {completed.length ? (
            <div className="match-grid">
              {[...completed]
                .sort((a, b) =>
                  (b.updated || "").localeCompare(a.updated || ""),
                )
                .slice(0, 3)
                .map((e) => (
                  <MatchCard key={e.id} e={e} data={data} />
                ))}
            </div>
          ) : (
            <Empty title="No results published" />
          )}
        </Section>
        <Section title="Meet the Teams" link="/teams">
          <TeamGrid rows={rows} data={data} />
        </Section>
        <Section
          title="Road to the Final"
          link="/knockouts"
          action="Full bracket"
        >
          <Bracket data={data} />
        </Section>
        {news.length > 0 && (
          <div id="announcements">
            <Section title="Announcements">
              <div className="announcement-list">
                {news.map((a) => (
                  <article className="card" key={a.id}>
                    <h3>{a.title}</h3>
                    <p>{a.body}</p>
                  </article>
                ))}
              </div>
            </Section>
          </div>
        )}
        {settings.sponsor && (
          <Section title="Tournament Sponsor">
            <Image
              unoptimized
              src={settings.sponsor}
              alt="Tournament sponsor"
              width="180"
              height="80"
              style={{ objectFit: "contain" }}
            />
          </Section>
        )}
      </div>
    </>
  );
}
