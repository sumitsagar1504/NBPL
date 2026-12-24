"use client";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useRef, useState, type FormEvent, type ReactNode } from "react";
import { ArrowDown, ArrowUp, Plus, RotateCcw } from "lucide-react";
import { commit, upload } from "@/app/actions";
import type { Command } from "@/lib/mutations";
import {
  compare,
  fixtures,
  formatDate,
  leagueComplete,
  rubberWinner,
  stageName,
  standings,
  summary,
  tieKeys,
  type Audit,
  type Data,
  type Encounter,
  type Rubber,
  type Settings,
  type Team,
  type Player,
  type Announcement,
  type TieKey,
} from "@/lib/tournament";
import { Badge, Bracket, Empty, Table } from "./ui";

type Run = (command: Command) => Promise<boolean>;
const names: Record<TieKey, string> = {
  points: "League points",
  difference: "Rally point difference",
  won: "Encounter wins",
  rubberWins: "Rubber wins",
};
const val = (form: FormData, key: string) => String(form.get(key) || "");
const checked = (form: FormData, key: string) => form.has(key);
function Field({
  name,
  label,
  value = "",
  type = "text",
  required = false,
}: {
  name: string;
  label: string;
  value?: string | number;
  type?: string;
  required?: boolean;
}) {
  return (
    <label className="form-field">
      {label}
      <input name={name} defaultValue={value} type={type} required={required} />
    </label>
  );
}
function Check({
  name,
  children,
  value = false,
}: {
  name: string;
  children: ReactNode;
  value?: boolean;
}) {
  return (
    <label className="check">
      <input type="checkbox" name={name} defaultChecked={value} />
      {children}
    </label>
  );
}
function Select({
  name,
  label,
  value,
  choices,
}: {
  name: string;
  label: string;
  value?: string;
  choices: [string, string][];
}) {
  return (
    <label className="form-field">
      {label}
      <select name={name} defaultValue={value}>
        {choices.map(([val, text]) => (
          <option key={val} value={val}>
            {text}
          </option>
        ))}
      </select>
    </label>
  );
}
function Form({
  children,
  run,
  make,
  button = "Save",
  busy = false,
}: {
  children: ReactNode;
  run: Run;
  make: (form: FormData, button: string) => Command;
  button?: string;
  busy?: boolean;
}) {
  const [error, setError] = useState("");
  function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError("");
    const f = new FormData(event.currentTarget);
    try {
      void run(
        make(
          f,
          (event.nativeEvent as SubmitEvent).submitter?.getAttribute("value") ||
            "",
        ),
      );
    } catch (err) {
      setError(err instanceof Error ? err.message : "Check the form values.");
    }
  }
  return (
    <form onSubmit={submit}>
      {children}
      {error && (
        <p className="notice error" role="alert">
          {error}
        </p>
      )}
      {button && (
        <button className="button primary" disabled={busy}>
          {button}
        </button>
      )}
    </form>
  );
}
function Media({
  value = "",
  name = "logo",
  label = "Image URL",
}: {
  value?: string;
  name?: string;
  label?: string;
}) {
  const [url, setUrl] = useState(value),
    [error, setError] = useState(""),
    [working, setWorking] = useState(false);
  return (
    <div>
      <label className="form-field">
        {label}
        <input
          name={name}
          value={url}
          onChange={(e) => setUrl(e.target.value)}
        />
      </label>
      <label className="form-field">
        Upload image
        <input
          aria-label={"Upload " + label.toLowerCase()}
          type="file"
          accept="image/png,image/jpeg,image/webp,image/avif"
          disabled={working}
          onChange={async (e) => {
            const file = e.target.files?.[0];
            if (!file) return;
            const f = new FormData();
            f.set("media", file);
            setError("");
            setWorking(true);
            try {
              const result = await upload(f);
              if (result.url) setUrl(result.url);
              else setError(result.error || "Upload failed.");
            } catch {
              setError("Upload failed.");
            } finally {
              setWorking(false);
            }
          }}
        />
      </label>
      {error && <p className="notice error">{error}</p>}
    </div>
  );
}
function TeamForm({
  team,
  data,
  run,
  busy,
}: {
  team?: Team;
  data: Data;
  run: Run;
  busy: boolean;
}) {
  return (
    <Form
      run={run}
      busy={busy}
      make={(f, remove) => {
        const value = {
          id: team?.id || crypto.randomUUID(),
          name: val(f, "name"),
          short: val(f, "short"),
          color: val(f, "color"),
          accent: val(f, "accent"),
          logo: val(f, "logo"),
          active: checked(f, "active"),
          captain: val(f, "captain"),
        };
        if (remove === "delete" && val(f, "confirmation") !== "DELETE")
          throw Error("Type DELETE before removing a team.");
        return { kind: "team", team: value, remove: remove === "delete" };
      }}
    >
      <div className="form-grid">
        <Field name="name" label="Team name" value={team?.name} required />
        <Field name="short" label="Short name" value={team?.short} required />
        <Field
          name="color"
          label="Primary colour"
          value={team?.color || "#1246a0"}
          type="color"
        />
        <Field
          name="accent"
          label="Secondary colour"
          value={team?.accent || "#c5f82a"}
          type="color"
        />
        <Media value={team?.logo} label="Logo URL" />
        {team && (
          <Select
            name="captain"
            label="Captain"
            value={team.captain || ""}
            choices={[
              ["", "No captain"],
              ...data.players
                .filter((p) => p.team === team.id && p.active)
                .map((p) => [p.id, p.name] as [string, string]),
            ]}
          />
        )}
      </div>
      <Check name="active" value={team?.active ?? true}>
        Active team
      </Check>
      {team && (
        <details>
          <summary>Remove unused team</summary>
          <Field name="confirmation" label="Type DELETE" />
          <button className="button danger" value="delete" disabled={busy}>
            Delete team
          </button>
        </details>
      )}
    </Form>
  );
}
function PlayerForm({
  player,
  data,
  run,
  busy,
}: {
  player?: Player;
  data: Data;
  run: Run;
  busy: boolean;
}) {
  return (
    <Form
      run={run}
      busy={busy}
      make={(f, remove) => {
        if (remove === "delete" && val(f, "confirmation") !== "DELETE")
          throw Error("Type DELETE before removing a player.");
        return {
          kind: "player",
          player: {
            id: player?.id || crypto.randomUUID(),
            name: val(f, "name"),
            team: val(f, "team"),
            active: checked(f, "active"),
            photo: val(f, "photo"),
          },
          remove: remove === "delete",
        };
      }}
    >
      <div className="form-grid">
        <Field name="name" label="Player name" value={player?.name} required />
        <Select
          name="team"
          label="Team"
          value={player?.team}
          choices={data.teams.map((t) => [t.id, t.name])}
        />
        <Media value={player?.photo} name="photo" label="Photo URL" />
      </div>
      <Check name="active" value={player?.active ?? true}>
        Active player
      </Check>
      {player && (
        <details>
          <summary>Remove unused player</summary>
          <Field name="confirmation" label="Type DELETE" />
          <button className="button danger" value="delete" disabled={busy}>
            Delete player
          </button>
        </details>
      )}
    </Form>
  );
}
function AnnouncementForm({
  item,
  run,
  busy,
}: {
  item?: Announcement;
  run: Run;
  busy: boolean;
}) {
  return (
    <Form
      run={run}
      busy={busy}
      make={(f) => ({
        kind: "announcement",
        announcement: {
          id: item?.id || crypto.randomUUID(),
          title: val(f, "title"),
          body: val(f, "body"),
          published: checked(f, "published"),
          pinned: checked(f, "pinned"),
          expires: val(f, "expires")
            ? new Date(val(f, "expires") + "+05:30").toISOString()
            : undefined,
        },
      })}
    >
      <div className="form-grid">
        <Field name="title" label="Title" required value={item?.title} />
        <Field
          name="expires"
          label="Expiry (IST)"
          type="datetime-local"
          value={localDate(item?.expires)}
        />
        <label className="form-field">
          Announcement
          <textarea name="body" defaultValue={item?.body} />
        </label>
      </div>
      <Check name="published" value={item?.published}>
        Publish on the homepage
      </Check>
      <Check name="pinned" value={item?.pinned}>
        Pin announcement
      </Check>
    </Form>
  );
}
function localDate(date?: string) {
  return date
    ? new Date(Date.parse(date) + 330 * 60000).toISOString().slice(0, 16)
    : "";
}
function Schedule({
  e,
  data,
  run,
  busy,
}: {
  e: Encounter;
  data: Data;
  run: Run;
  busy: boolean;
}) {
  const label = (id: string) => data.teams.find((t) => t.id === id)?.name;
  return (
    <details className="card">
      <summary>
        {e.number || "Historical"} · {label(e.a)} vs {label(e.b)} · {e.status}
        {e.date ? " · " + formatDate(e.date) : ""}
      </summary>
      {e.status === "complete" || e.status === "live" ? (
        <Link
          className="button secondary"
          href={"/admin/matches?encounter=" + e.id}
        >
          Open scorecard
        </Link>
      ) : (
        <Form
          run={run}
          busy={busy}
          button="Save schedule"
          make={(f) => ({
            kind: "schedule",
            id: e.id,
            version: e.version,
            date: val(f, "date")
              ? new Date(val(f, "date") + "+05:30").toISOString()
              : "",
            court: val(f, "court"),
            venue: val(f, "venue"),
            operation: val(f, "status") as
              | "scheduled"
              | "postponed"
              | "cancelled",
          })}
        >
          <div className="form-grid">
            <Field
              name="date"
              label="Date and time (IST)"
              type="datetime-local"
              value={localDate(e.date)}
            />
            <Field
              name="venue"
              label="Venue"
              value={e.venue || data.settings.venue}
            />
            <Field name="court" label="Court number" value={e.court} />
            <Select
              name="status"
              label="Status"
              value={e.status}
              choices={[
                ["scheduled", "Scheduled"],
                ["postponed", "Postponed"],
                ["cancelled", "Cancelled"],
              ]}
            />
          </div>
        </Form>
      )}
    </details>
  );
}
function ScoreEditor({
  e,
  data,
  audit,
  run,
  busy,
  liveMode,
}: {
  e: Encounter;
  data: Data;
  audit: Audit[];
  run: Run;
  busy: boolean;
  liveMode: boolean;
}) {
  const [rubbers, setRubbers] = useState(e.rubbers),
    [reason, setReason] = useState(""),
    [reset, setReset] = useState(false),
    [preview, setPreview] = useState(false),
    [publish, setPublish] = useState(false),
    [correction, setCorrection] = useState(false),
    [editorError, setEditorError] = useState(""),
    [advanceConfirmed, setAdvanceConfirmed] = useState(false);
  const a = data.teams.find((t) => t.id === e.a),
    b = data.teams.find((t) => t.id === e.b),
    complete = e.status === "complete",
    result = summary(rubbers);
  const current = e.rubbers.findIndex((r) => rubberWinner(r.score) === null),
    active = e.rubbers[current],
    last = audit.at(-1);
  const event = last?.after as
    | { id?: string; version: number; index: number; side: 0 | 1 }
    | undefined;
  const fresh = e.rubbers.every(
    (r, i) => JSON.stringify(r) === JSON.stringify(rubbers[i]),
  );
  const awaitingNext = Boolean(
    active &&
    last?.action === "rally" &&
    event?.id === e.id &&
    event.version === e.version &&
    event.index !== current &&
    !advanceConfirmed,
  );
  function update(index: number, value: Rubber) {
    setRubbers((previous) => previous.map((r, i) => (i === index ? value : r)));
    setPublish(false);
  }
  function move(index: number, to: number) {
    setRubbers((previous) => {
      const next = [...previous];
      [next[index], next[to]] = [next[to], next[index]];
      return next;
    });
    setPublish(false);
  }
  function save(mode: "draft" | "live" | "publish" | "correct") {
    setEditorError("");
    if (
      rubbers.some((r) =>
        r.score.some((n) => !Number.isSafeInteger(n) || n < 0),
      )
    ) {
      setEditorError("Enter a non-negative whole number in every score field.");
      return;
    }
    if ((mode === "publish" || mode === "correct") && !result.complete) {
      setEditorError("Complete all five rubbers before publication.");
      return;
    }
    void run({
      kind: "score",
      id: e.id,
      version: e.version,
      rubbers: rubbers.map((r) => ({
        ...r,
        players: [r.players[0].filter(Boolean), r.players[1].filter(Boolean)],
      })),
      mode,
      reason,
      resetKnockouts: reset,
    });
  }
  return (
    <>
      <div className="detail-score">
        <div>
          <Badge team={a} size={58} />
          <strong>{a?.name}</strong>
        </div>
        <b>{result.wins.join(" – ")}</b>
        <div>
          <Badge team={b} size={58} />
          <strong>{b?.name}</strong>
        </div>
      </div>
      {e.status === "cancelled" || e.status === "postponed" ? (
        <p className="notice">
          Reschedule this encounter before entering scores.
        </p>
      ) : (
        <>
          {liveMode && e.status === "live" && (
            <div className="rally-board">
              <h3>
                {active
                  ? active.category + " · Rubber " + (current + 1) + " of 5"
                  : "All five rubbers complete"}
              </h3>
              {active && (
                <>
                  <p>
                    {Math.min(...active.score) >= 14
                      ? "Deuce · win by two"
                      : active.score.some((_, side) => {
                            const next = [...active.score] as [number, number];
                            next[side]++;
                            return rubberWinner(next) !== null;
                          })
                        ? "Game point"
                        : "Rally scoring active"}
                  </p>
                  {awaitingNext && (
                    <button
                      className="button outline"
                      onClick={() => setAdvanceConfirmed(true)}
                    >
                      Next rubber
                    </button>
                  )}
                  <div className="rally-grid">
                    {[a, b].map((team, index) => (
                      <div key={team?.id || index}>
                        <b>{active.score[index]}</b>
                        <span>{team?.name}</span>
                        <button
                          disabled={busy || !fresh || awaitingNext}
                          className="button primary"
                          onClick={() =>
                            void run({
                              kind: "rally",
                              id: e.id,
                              version: e.version,
                              index: current,
                              side: index as 0 | 1,
                            })
                          }
                        >
                          <Plus size={20} />1 point
                        </button>
                      </div>
                    ))}
                  </div>
                </>
              )}
              <div className="toolbar">
                <button
                  className="button outline"
                  disabled={
                    busy ||
                    !fresh ||
                    last?.action !== "rally" ||
                    event?.id !== e.id ||
                    event?.version !== e.version
                  }
                  onClick={() =>
                    event &&
                    void run({
                      kind: "undo",
                      id: e.id,
                      version: e.version,
                      index: event.index,
                      side: event.side,
                      eventVersion: event.version,
                    })
                  }
                >
                  <RotateCcw size={14} /> Undo last rally
                </button>
              </div>
            </div>
          )}
          {complete && !correction ? (
            <div className="toolbar">
              <button
                className="button secondary"
                onClick={() => setCorrection(true)}
              >
                Edit published result
              </button>
            </div>
          ) : null}
          <div className="cards">
            {rubbers.map((r, i) => {
              const w = rubberWinner(r.score);
              return (
                <article className="card" key={r.category}>
                  <div className="admin-row">
                    <h3>
                      {i + 1}. {r.category}
                    </h3>
                    {(!complete || correction) && (
                      <div>
                        <button
                          className="button secondary"
                          aria-label={"Move " + r.category + " up"}
                          disabled={i === 0 || busy}
                          onClick={() => move(i, i - 1)}
                        >
                          <ArrowUp size={15} />
                        </button>{" "}
                        <button
                          className="button secondary"
                          aria-label={"Move " + r.category + " down"}
                          disabled={i === 4 || busy}
                          onClick={() => move(i, i + 1)}
                        >
                          <ArrowDown size={15} />
                        </button>
                      </div>
                    )}
                  </div>
                  {complete && (
                    <p>
                      Published score ·{" "}
                      {e.rubbers
                        .find((x) => x.category === r.category)
                        ?.score.join("–")}
                    </p>
                  )}
                  <div className="rubber-grid">
                    {[a, b].map((team, idx) => (
                      <div key={team?.id || idx}>
                        <label className="form-field">
                          {team?.short} rally points
                          <input
                            inputMode="numeric"
                            aria-label={
                              r.category + " " + team?.short + " score"
                            }
                            type="number"
                            min="0"
                            step="1"
                            disabled={(complete && !correction) || busy}
                            value={
                              Number.isNaN(r.score[idx]) ? "" : r.score[idx]
                            }
                            onChange={(ev) => {
                              const score = [...r.score] as [number, number];
                              score[idx] = ev.target.valueAsNumber;
                              update(i, { ...r, score });
                            }}
                          />
                        </label>
                        {Array.from(
                          { length: r.category.startsWith("Singles") ? 1 : 2 },
                          (_, slot) => (
                            <label className="form-field" key={slot}>
                              Player {slot + 1}
                              <select
                                disabled={(complete && !correction) || busy}
                                value={r.players[idx][slot] || ""}
                                onChange={(ev) => {
                                  const players = structuredClone(r.players);
                                  players[idx][slot] = ev.target.value;
                                  update(i, { ...r, players });
                                }}
                              >
                                <option value="">Unassigned</option>
                                {data.players
                                  .filter(
                                    (p) =>
                                      p.team === team?.id &&
                                      (p.active ||
                                        r.players[idx].includes(p.id)),
                                  )
                                  .map((p) => (
                                    <option value={p.id} key={p.id}>
                                      {p.name}
                                    </option>
                                  ))}
                              </select>
                            </label>
                          ),
                        )}
                      </div>
                    ))}
                  </div>
                  <p>
                    {w === null
                      ? "Unfinished"
                      : "Rubber winner · " + (w === 0 ? a?.name : b?.name)}
                  </p>
                </article>
              );
            })}
          </div>
          <div className="preview-line">
            Rally points · {result.rallies.join("–")} · Point difference ·{" "}
            {result.rallies[0] - result.rallies[1]} /{" "}
            {result.rallies[1] - result.rallies[0]}
            {e.stage === "league" &&
              " · League points preview · " + result.points.join("–")}
            {result.winner !== null &&
              " · Encounter winner · " +
                (result.winner === 0 ? a?.name : b?.name)}
          </div>
          {preview && (
            <div className="notice">
              Preview ·{" "}
              {result.complete
                ? "Five valid scores ready for publication."
                : "Complete all five rubbers before publishing."}{" "}
              {result.winner !== null &&
                "Winning bonus · " + (e.stage === "league" ? 5 : 0)}
            </div>
          )}
          {(!complete || correction) && (
            <>
              <label className="form-field">
                Correction reason
                <input
                  value={reason}
                  onChange={(ev) => setReason(ev.target.value)}
                />
              </label>
              {complete && data.seeds.length > 0 && (
                <label className="check">
                  <input
                    type="checkbox"
                    checked={reset}
                    onChange={(ev) => setReset(ev.target.checked)}
                  />{" "}
                  Reset affected knockout results if the pairing changes
                </label>
              )}
              <div className="toolbar">
                {!complete && (
                  <button
                    className="button secondary"
                    disabled={busy}
                    onClick={() => save("draft")}
                  >
                    Save Draft
                  </button>
                )}
                {!complete && e.status !== "live" && (
                  <button
                    className="button secondary"
                    disabled={busy}
                    onClick={() => save("live")}
                  >
                    Start Live Match
                  </button>
                )}
                <button
                  className="button secondary"
                  onClick={() => setPreview(!preview)}
                >
                  Preview Result
                </button>
                <button
                  className="button primary"
                  disabled={busy}
                  onClick={() => {
                    setPublish(true);
                    setPreview(true);
                  }}
                >
                  {complete ? "Publish Correction" : "Publish Result"}
                </button>
                {complete && (
                  <button
                    className="button secondary"
                    onClick={() => {
                      setRubbers(e.rubbers);
                      setCorrection(false);
                      setPublish(false);
                      setPreview(false);
                    }}
                  >
                    Cancel Edit
                  </button>
                )}
              </div>
              {publish && (
                <div className="notice">
                  <p>
                    Confirm publication of all five rubber scores. The standings
                    and bracket update from the saved result.
                  </p>
                  <div className="toolbar">
                    <button
                      className="button primary"
                      disabled={busy}
                      onClick={() => save(complete ? "correct" : "publish")}
                    >
                      Confirm publication
                    </button>
                    <button
                      className="button secondary"
                      onClick={() => setPublish(false)}
                    >
                      Cancel
                    </button>
                  </div>
                </div>
              )}
            </>
          )}
          {editorError && (
            <p className="notice error" role="alert">
              {editorError}
            </p>
          )}
        </>
      )}
    </>
  );
}
export default function AdminTools({
  data,
  audit,
  page,
  chosen,
}: {
  data: Data;
  audit: Audit[];
  page: string;
  chosen?: string;
}) {
  const router = useRouter(),
    guard = useRef(false);
  const [busy, setBusy] = useState(false),
    [feedback, setFeedback] = useState<{ message?: string; error?: string }>(
      {},
    ),
    [order, setOrder] = useState<string[]>([]);
  const rows = standings(data),
    teamName = (id: string) => data.teams.find((t) => t.id === id)?.name || id;
  const matches = [...data.encounters].sort(
    (a, b) => a.number - b.number || a.id.localeCompare(b.id),
  );
  const active = data.teams.filter((t) => t.active),
    published = matches.filter(
      (e) => e.stage === "league" && e.status === "complete",
    );
  const run: Run = async (command) => {
    if (guard.current) return false;
    guard.current = true;
    setBusy(true);
    setFeedback({});
    try {
      const result = await commit(command, crypto.randomUUID());
      setFeedback(result);
      if (result.error) return false;
      router.refresh();
      return true;
    } catch {
      setFeedback({
        error: "Connection interrupted. Refresh the dashboard before retrying.",
      });
      return false;
    } finally {
      setBusy(false);
      guard.current = false;
    }
  };
  const download = () => {
    const url = URL.createObjectURL(
        new Blob([JSON.stringify(data, null, 2)], { type: "application/json" }),
      ),
      a = document.createElement("a");
    a.href = url;
    a.download =
      "NBPL-" + data.settings.season.replace(/[^a-zA-Z0-9]+/g, "-") + ".json";
    a.click();
    setTimeout(() => URL.revokeObjectURL(url), 5000);
  };
  let view: ReactNode;
  if (page === "dashboard") {
    view = (
      <>
        <div className="cards">
          {[
            ["Registered teams", active.length],
            ["Registered players", data.players.filter((p) => p.active).length],
            ["League encounters complete", published.length],
            ["Remaining league encounters", 21 - published.length],
            [
              "Live encounters",
              matches.filter((e) => e.status === "live").length,
            ],
            [
              "Table leader",
              published.length ? rows[0]?.team.name : "Awaiting results",
            ],
            [
              "Knockouts",
              data.seeds.length ? "Bracket seeded" : "Awaiting qualification",
            ],
          ].map(([label, value]) => (
            <div className="card" key={label}>
              <h3>{value}</h3>
              <p>{label}</p>
            </div>
          ))}
        </div>
        <div className="toolbar">
          {[
            ["teams", "Add Team"],
            ["players", "Add Player"],
            ["fixtures", "Generate Fixtures"],
            ["matches", "Enter Result"],
            ["live-scoring", "Update Live Score"],
            ["announcements", "Publish Announcement"],
            ["exports", "Export Points Table"],
          ].map(([path, label]) => (
            <Link
              key={path}
              className="button secondary"
              href={"/admin/" + path}
            >
              {label}
            </Link>
          ))}
        </div>
        <Table rows={rows} data={data} />
        <div className="card">
          <h3>Recent activity</h3>
          {audit
            .slice(-4)
            .reverse()
            .map((event, i) => (
              <p key={i}>
                {formatDate(event.at)} · {event.action}
              </p>
            ))}
        </div>
      </>
    );
  } else if (page === "teams") {
    view = (
      <>
        <details className="card">
          <summary>Add Team</summary>
          <TeamForm data={data} run={run} busy={busy} />
        </details>
        {data.teams.map((t) => (
          <details className="card" key={t.id}>
            <summary>
              {t.name} · {t.active ? "Active" : "Archived"}
            </summary>
            <TeamForm team={t} data={data} run={run} busy={busy} />
          </details>
        ))}
      </>
    );
  } else if (page === "players") {
    view = (
      <>
        <details className="card">
          <summary>Add Player</summary>
          <PlayerForm data={data} run={run} busy={busy} />
        </details>
        {data.players.map((p) => (
          <details className="card" key={p.id}>
            <summary>
              {p.name} · {teamName(p.team)} · {p.active ? "Active" : "Inactive"}
            </summary>
            <PlayerForm player={p} data={data} run={run} busy={busy} />
            <h3>Rubber history</h3>
            {matches
              .filter(
                (e) =>
                  e.status === "complete" &&
                  e.rubbers.some((r) => r.players.flat().includes(p.id)),
              )
              .map((e) => (
                <p key={e.id}>
                  <Link href={"/matches/" + e.id}>
                    Encounter {e.number} · {teamName(e.a)} vs {teamName(e.b)}
                  </Link>
                </p>
              ))}
          </details>
        ))}
      </>
    );
  } else if (page === "fixtures") {
    const preview = order.length === 7 ? fixtures(order) : null;
    view = (
      <>
        <div className="toolbar">
          <button
            className="button secondary"
            disabled={active.length !== 7 || busy}
            onClick={() => setOrder(active.map((t) => t.id))}
          >
            Preview fixtures
          </button>
          <button
            className="button secondary"
            disabled={active.length !== 7 || busy}
            onClick={() =>
              setOrder(
                active
                  .map((t) => ({ id: t.id, key: Math.random() }))
                  .sort((a, b) => a.key - b.key)
                  .map((t) => t.id),
              )
            }
          >
            Randomize preview
          </button>
          {preview && (
            <button
              disabled={busy}
              className="button primary"
              onClick={async () => {
                if (await run({ kind: "fixtures", order })) setOrder([]);
              }}
            >
              Confirm fixture generation
            </button>
          )}
        </div>
        {preview && (
          <div className="cards">
            {preview.byes.map((bye, i) => (
              <div className="card" key={bye}>
                <h3>Round {i + 1}</h3>
                <p>Bye · {teamName(bye)}</p>
                {preview.encounters
                  .filter((e) => e.round === i + 1)
                  .map((e) => (
                    <p key={e.number}>
                      {teamName(e.a)} vs {teamName(e.b)}
                    </p>
                  ))}
              </div>
            ))}
          </div>
        )}
        {matches.map((e) => (
          <Schedule
            key={e.id + ":" + e.version}
            e={e}
            data={data}
            run={run}
            busy={busy}
          />
        ))}
        {!matches.length && !preview && <Empty title="No fixtures generated" />}
        <details className="card">
          <summary>Import verified historical results</summary>
          <Form
            run={run}
            busy={busy}
            button="Import historical results"
            make={(f) => ({
              kind: "import",
              records: JSON.parse(val(f, "records")),
              reason: val(f, "reason"),
            })}
          >
            <p>
              Include verified pairings and all five scores. Import before
              generating the remaining fixture list. Team identifiers ·{" "}
              {data.teams.map((t) => t.id).join(", ")}
            </p>
            <div className="form-grid">
              <Field name="reason" label="Source and reason" required />
              <label className="form-field">
                Historical records (JSON)
                <textarea name="records" required />
              </label>
            </div>
          </Form>
        </details>
      </>
    );
  } else if (page === "matches" || page === "live-scoring") {
    const e = matches.find((m) => m.id === chosen);
    const filtered =
      page === "live-scoring"
        ? [...matches].sort(
            (a, b) =>
              Number(b.status === "live") - Number(a.status === "live") ||
              a.number - b.number,
          )
        : matches;
    view = (
      <>
        {e ? (
          <>
            <Link className="button secondary" href={"/admin/" + page}>
              All encounters
            </Link>{" "}
            <Link
              className="button secondary"
              href={
                (page === "matches"
                  ? "/admin/live-scoring"
                  : "/admin/matches") +
                "?encounter=" +
                e.id
              }
            >
              {page === "matches" ? "Rally scoring" : "Manual score entry"}
            </Link>
            <ScoreEditor
              key={e.id + ":" + e.version}
              e={e}
              data={data}
              audit={audit}
              run={run}
              busy={busy}
              liveMode={page === "live-scoring"}
            />
          </>
        ) : filtered.length ? (
          <div className="cards">
            {filtered.map((e) => (
              <Link
                className="card"
                key={e.id}
                href={"/admin/" + page + "?encounter=" + e.id}
              >
                <strong>
                  {teamName(e.a)} vs {teamName(e.b)}
                </strong>
                <p>
                  {stageName[e.stage]} · {e.status}
                </p>
              </Link>
            ))}
          </div>
        ) : (
          <Empty title="Generate fixtures to begin scoring" />
        )}
      </>
    );
  } else if (page === "standings") {
    view = (
      <>
        <Table data={data} rows={rows} />
        <details className="card">
          <summary>Record a league point adjustment</summary>
          <Form
            run={run}
            busy={busy}
            button="Record adjustment"
            make={(f) => ({
              kind: "adjust",
              team: val(f, "team"),
              amount: Number(val(f, "amount")),
              reason: val(f, "reason"),
              resetKnockouts: checked(f, "reset"),
            })}
          >
            <div className="form-grid">
              <Select
                name="team"
                label="Team"
                choices={active.map((t) => [t.id, t.name])}
              />
              <Field
                name="amount"
                label="League points to add or subtract"
                type="number"
                required
              />
              <Field name="reason" label="Reason for adjustment" required />
            </div>
            <Check name="reset">
              Reset affected knockout matches if seeds change
            </Check>
          </Form>
        </details>
      </>
    );
  } else if (page === "knockouts") {
    const ready = leagueComplete(data),
      tied = rows
        .slice(0, 4)
        .some(
          (r, i) =>
            rows[i + 1] && !compare(r, rows[i + 1], data.settings.tieBreakers),
        );
    view = (
      <>
        <Bracket data={data} />
        {data.seeds.length ? (
          <p className="notice">Semifinal qualification confirmed.</p>
        ) : !ready ? (
          <p className="notice">
            {published.length} of 21 league encounters complete.
          </p>
        ) : (
          <div className="card">
            <h3>Confirm semifinal qualification</h3>
            {tied && (
              <p className="notice">
                Competitive tie detected. Resolve the tied positions and record
                the reason.
              </p>
            )}
            <Form
              run={run}
              busy={busy}
              button="Confirm and generate semifinals"
              make={(f) => ({
                kind: "qualify",
                seeds: [0, 1, 2, 3].map((i) => val(f, "seed" + i)),
                reason: val(f, "reason"),
              })}
            >
              <div className="form-grid">
                {rows.slice(0, 4).map((r, i) => (
                  <Select
                    key={r.team.id}
                    name={"seed" + i}
                    label={"Seed " + (i + 1)}
                    value={r.team.id}
                    choices={rows
                      .filter((s) => !compare(r, s, data.settings.tieBreakers))
                      .map((s) => [s.team.id, s.team.name])}
                  />
                ))}
                <Field
                  name="reason"
                  label="Tie resolution reason"
                  required={tied}
                />
              </div>
            </Form>
          </div>
        )}
      </>
    );
  } else if (page === "announcements") {
    view = (
      <>
        <details className="card">
          <summary>New announcement</summary>
          <AnnouncementForm run={run} busy={busy} />
        </details>
        {data.announcements.map((item) => (
          <details className="card" key={item.id}>
            <summary>
              {item.title} · {item.published ? "Published" : "Draft"}
            </summary>
            <AnnouncementForm item={item} run={run} busy={busy} />
          </details>
        ))}
      </>
    );
  } else if (page === "settings") {
    const s = data.settings;
    const fields: [keyof Settings, string, string?][] = [
      ["name", "Tournament name"],
      ["abbreviation", "Abbreviation"],
      ["season", "Season"],
      ["venue", "Venue"],
      ["location", "Location"],
      ["start", "Start date", "date"],
      ["end", "End date", "date"],
      ["organizer", "Organizer"],
      ["contact", "Contact"],
      ["social", "Social media URL"],
    ];
    view = (
      <>
        <div className="card">
          <Form
            run={run}
            busy={busy}
            make={(f) => ({
              kind: "settings",
              settings: {
                ...s,
                ...Object.fromEntries(
                  fields.map(([key]) => [key, val(f, key)]),
                ),
                logo: val(f, "logo"),
                sponsor: val(f, "sponsor"),
                rules: val(f, "rules"),
                status: val(f, "status") as Settings["status"],
                tieBreakers: tieKeys.map((_, i) => val(f, "tie" + i) as TieKey),
              },
            })}
          >
            <div className="form-grid">
              {fields.map(([key, label, type]) => (
                <Field
                  key={key}
                  name={key}
                  label={label}
                  value={String(s[key])}
                  type={type}
                  required={[
                    "name",
                    "abbreviation",
                    "season",
                    "location",
                  ].includes(key)}
                />
              ))}
              <Media value={s.logo} label="Tournament logo URL" />
              <Media
                value={s.sponsor}
                name="sponsor"
                label="Sponsor logo URL"
              />
              <Select
                name="status"
                label="Tournament status"
                value={s.status}
                choices={[
                  ["upcoming", "Upcoming"],
                  ["active", "Active"],
                  ["complete", "Complete"],
                  ["archived", "Archived"],
                ]}
              />
              <label className="form-field">
                Additional rules
                <textarea name="rules" defaultValue={s.rules} />
              </label>
              {s.tieBreakers.map((key, i) => (
                <Select
                  key={i}
                  name={"tie" + i}
                  label={"Tie-breaker priority " + (i + 1)}
                  value={key}
                  choices={tieKeys.map((k) => [k, names[k]])}
                />
              ))}
            </div>
            <p>
              Format · seven teams, three doubles, two singles, 15 rally points,
              win by two, five league points per rubber, five for the encounter
              win, four qualifiers.
            </p>
          </Form>
        </div>
        <details className="card">
          <summary>Archive and start a new season</summary>
          <p>
            This closes the active season and clears the current schedule,
            scores, adjustments and announcements. Rosters and branding carry
            forward.
          </p>
          <Form
            run={run}
            busy={busy}
            button="Start new season"
            make={(f) => ({
              kind: "season",
              confirmation: val(f, "confirmation"),
              season: val(f, "season"),
            })}
          >
            <div className="form-grid">
              <Field name="season" label="New season name" required />
              <Field name="confirmation" label="Type NEW SEASON" required />
            </div>
          </Form>
        </details>
        <details className="card">
          <summary>Reset active tournament</summary>
          <p>
            This clears active encounters, published scores, the bracket,
            announcements and adjustments. The action is recorded.
          </p>
          <button className="button secondary" onClick={download}>
            Export current data
          </button>
          <Form
            run={run}
            busy={busy}
            button="Reset tournament"
            make={(f) => ({
              kind: "reset",
              confirmation: val(f, "confirmation"),
            })}
          >
            <Field name="confirmation" label="Type RESET NBPL" required />
          </Form>
        </details>
      </>
    );
  } else if (page === "activity") {
    view = audit.length ? (
      <div>
        {[...audit].reverse().map((event, i) => (
          <details className="card" key={i}>
            <summary>
              {formatDate(event.at)} IST · {event.action}
            </summary>
            {event.reason && <p>{event.reason}</p>}
            {event.before !== undefined && (
              <pre style={{ overflow: "auto" }}>
                {JSON.stringify(event.before, null, 2)}
              </pre>
            )}
            {event.after !== undefined && (
              <pre style={{ overflow: "auto" }}>
                {JSON.stringify(event.after, null, 2)}
              </pre>
            )}
          </details>
        ))}
      </div>
    ) : (
      <Empty title="No activity yet" />
    );
  } else {
    view = (
      <>
        <div className="toolbar">
          {[
            ["standings", "Points Table"],
            ["fixtures", "Fixture List"],
            ["results", "Tournament Results"],
            ["statistics", "Team Statistics"],
            ["knockouts", "Knockout Bracket"],
          ].map(([path, label]) => (
            <Link className="button secondary" key={path} href={"/" + path}>
              {label}
            </Link>
          ))}
          <button className="button primary" onClick={download}>
            Export full tournament JSON
          </button>
        </div>
        <p>
          Open a public view to export its PNG, PDF or CSV. Each encounter
          scorecard has its own export controls.
        </p>
      </>
    );
  }
  return (
    <>
      {(feedback.error || feedback.message) && (
        <div
          className={"notice admin-feedback" + (feedback.error ? " error" : "")}
          role={feedback.error ? "alert" : "status"}
        >
          {feedback.error || feedback.message}
        </div>
      )}
      {view}
    </>
  );
}
