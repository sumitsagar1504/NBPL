import { z } from "zod";
import {
  categories,
  compare,
  fixtures,
  leagueComplete,
  newEncounter,
  pairing,
  playableScore,
  rubberWinner,
  standings,
  summary,
  tieKeys,
  type Data,
  type Audit,
  type Encounter,
  type Settings,
} from "./tournament";

const id = z.string().min(1).max(80);
const label = z.string().trim().min(1).max(160);
const note = z.string().trim().max(4000);
const asset = z
  .string()
  .max(1000)
  .refine((x) => !x || /^\/[^/]/.test(x) || /^https:\/\//.test(x));
const score = z.tuple([z.number().int().min(0), z.number().int().min(0)]);
const prediction = z.object({
  category: z.enum(categories),
  score,
  players: z.tuple([z.array(id), z.array(id)]),
});
const target = { id, version: z.number().int().min(0) };
const commands = z.discriminatedUnion("kind", [
  z.object({ kind: z.literal("fixtures"), order: z.array(id).length(7) }),
  z.object({
    kind: z.literal("schedule"),
    ...target,
    date: z.string().datetime({ offset: true }).or(z.literal("")),
    court: note,
    venue: note,
    operation: z.enum(["scheduled", "postponed", "cancelled"]),
  }),
  z.object({
    kind: z.literal("score"),
    ...target,
    mode: z.enum(["draft", "live", "publish", "correct"]),
    rubbers: z.array(prediction).length(5),
    reason: note.optional(),
    resetKnockouts: z.boolean().optional(),
  }),
  z.object({
    kind: z.literal("rally"),
    ...target,
    index: z.number().int().min(0).max(4),
    side: z.union([z.literal(0), z.literal(1)]),
  }),
  z.object({
    kind: z.literal("undo"),
    ...target,
    eventVersion: z.number().int(),
    index: z.number().int().min(0).max(4),
    side: z.union([z.literal(0), z.literal(1)]),
  }),
  z.object({
    kind: z.literal("qualify"),
    seeds: z.array(id).length(4),
    reason: note,
  }),
  z.object({
    kind: z.literal("team"),
    team: z.object({
      id,
      name: label,
      short: z.string().min(1).max(10),
      logo: asset,
      color: z.string().regex(/^#[\da-f]{6}$/i),
      accent: z.string().regex(/^#[\da-f]{6}$/i),
      active: z.boolean(),
      captain: z.string().optional(),
    }),
    remove: z.boolean().optional(),
  }),
  z.object({
    kind: z.literal("player"),
    player: z.object({
      id,
      team: id,
      name: label,
      photo: asset.optional(),
      active: z.boolean(),
    }),
    remove: z.boolean().optional(),
  }),
  z.object({
    kind: z.literal("announcement"),
    announcement: z.object({
      id,
      title: label,
      body: note,
      published: z.boolean(),
      pinned: z.boolean(),
      expires: z.string().datetime({ offset: true }).optional(),
    }),
  }),
  z.object({
    kind: z.literal("settings"),
    settings: z.object({
      name: label,
      abbreviation: label,
      season: label,
      venue: note,
      location: label,
      start: note,
      end: note,
      organizer: note,
      contact: note,
      social: asset,
      logo: asset,
      sponsor: asset,
      rules: note,
      status: z.enum(["upcoming", "active", "complete", "archived"]),
      tieBreakers: z.array(z.enum(tieKeys)).length(4),
    }),
  }),
  z.object({
    kind: z.literal("adjust"),
    team: id,
    amount: z
      .number()
      .int()
      .min(-180)
      .max(180)
      .refine((n) => n !== 0),
    reason: label,
    resetKnockouts: z.boolean().optional(),
  }),
  z.object({
    kind: z.enum(["reset", "season"]),
    confirmation: z.string(),
    season: label.optional(),
  }),
  z.object({
    kind: z.literal("import"),
    records: z
      .array(z.object({ a: id, b: id, rubbers: z.array(prediction).length(5) }))
      .min(1)
      .max(21),
    reason: label,
  }),
]);
export type Command = z.infer<typeof commands>;
function upsert<T extends { id: string }>(items: T[], value: T) {
  const index = items.findIndex((item) => item.id === value.id);
  if (index < 0) items.push(value);
  else items[index] = value;
}
function current(data: Data, id: string, version: number) {
  const record = data.encounters.find((item) => item.id === id);
  if (!record || record.version !== version)
    throw Error("This encounter changed. Reload its scorecard before saving.");
  return record;
}
function validateRubbers(
  data: Data,
  e: Encounter,
  rubbers: Encounter["rubbers"],
) {
  if (new Set(rubbers.map((r) => r.category)).size !== 5)
    throw Error("Include each of the five rubber categories once.");
  for (const rubber of rubbers) {
    if (!playableScore(rubber.score))
      throw Error("Invalid rally score for " + rubber.category + ".");
    rubber.players.forEach((players, side) => {
      const limit = rubber.category.startsWith("Singles") ? 1 : 2;
      if (
        (players.length !== 0 && players.length !== limit) ||
        new Set(players).size !== players.length ||
        players.some(
          (id) =>
            !data.players.some(
              (p) => p.id === id && p.team === (side === 0 ? e.a : e.b),
            ),
        )
      )
        throw Error("Check player selections for " + rubber.category + ".");
    });
  }
}
function clearBracket(data: Data, explicit: boolean | undefined) {
  if (
    data.encounters.some(
      (e) =>
        e.stage !== "league" &&
        (e.status === "live" || e.status === "complete"),
    ) &&
    !explicit
  )
    throw Error(
      "This changes knockout seeding. Confirm clearing affected knockout encounters before retrying.",
    );
  data.encounters = data.encounters.filter((e) => e.stage === "league");
  data.seeds = [];
  data.settings.status = "active";
}
function advance(data: Data, explicit?: boolean) {
  const semis = data.encounters
    .filter((e) => e.stage === "semi")
    .sort((a, b) => a.number - b.number);
  if (semis.length !== 2 || semis.some((e) => e.status !== "complete")) return;
  const [a, b] = semis.map((e) =>
    summary(e.rubbers).winner === 0 ? e.a : e.b,
  );
  const final = data.encounters.find((e) => e.stage === "final");
  if (final?.a === a && final.b === b) return;
  if (
    final &&
    (final.status === "live" || final.status === "complete") &&
    !explicit
  )
    throw Error(
      "This changes the final pairing. Confirm resetting the final before saving.",
    );
  data.encounters = data.encounters.filter((e) => e.stage !== "final");
  data.encounters.push(newEncounter(a, b, "final", 9, 24));
  data.settings.status = "active";
}
function qualificationTies(data: Data) {
  const ranking = standings(data);
  return ranking
    .slice(0, 4)
    .flatMap((row) =>
      ranking
        .filter(
          (other) =>
            row.team.id !== other.team.id &&
            !compare(row, other, data.settings.tieBreakers),
        )
        .map((other) => pairing(row.team.id, other.team.id)),
    )
    .sort()
    .join("|");
}
function verifySeeds(data: Data, original: Data, explicit?: boolean) {
  if (!data.seeds.length) return;
  const ranking = standings(data);
  const valid = data.seeds.every((id, i) => {
    const row = ranking.find((r) => r.team.id === id);
    return row && !compare(row, ranking[i], data.settings.tieBreakers);
  });
  if (!valid || qualificationTies(data) !== qualificationTies(original))
    clearBracket(data, explicit);
}
export function execute(
  original: Data,
  input: unknown,
  audit: Audit[] = [],
): { data: Data; entry: Audit } {
  const parsed = commands.safeParse(input);
  if (!parsed.success) throw Error("Check the submitted values and try again.");
  const command = parsed.data;
  const data = structuredClone(original);
  const now = new Date().toISOString();
  const entry: Audit = { action: command.kind, at: now };
  const teamIds = new Set(data.teams.filter((t) => t.active).map((t) => t.id));
  switch (command.kind) {
    case "fixtures": {
      if (command.order.some((id) => !teamIds.has(id)) || teamIds.size !== 7)
        throw Error("Activate exactly seven teams before generating fixtures.");
      const generated = fixtures(command.order);
      const existing = data.encounters.filter((e) => e.stage === "league");
      const pairs = new Set(existing.map((e) => pairing(e.a, e.b)));
      const additions = generated.encounters.filter(
        (e) => !pairs.has(pairing(e.a, e.b)),
      );
      if (!additions.length) throw Error("All league fixtures already exist.");
      // Historical results without a round inherit the round of their actual pairing.
      for (const e of existing.filter((e) => e.round === 0)) {
        const match = generated.encounters.find(
          (g) => pairing(g.a, g.b) === pairing(e.a, e.b),
        )!;
        e.round = match.round;
        e.number = match.number;
      }
      data.encounters.push(...additions);
      data.byes = generated.byes;
      data.settings.status = "active";
      break;
    }
    case "schedule": {
      const e = current(data, command.id, command.version);
      if (e.status === "complete" || e.status === "live")
        throw Error(
          "Finish a live encounter or correct a published result in the score editor.",
        );
      if (command.date && command.operation === "scheduled") {
        const conflict = data.encounters.find(
          (other) =>
            other.id !== e.id &&
            other.date &&
            (other.status === "scheduled" || other.status === "live") &&
            Math.abs(Date.parse(other.date) - Date.parse(command.date)) <
              3600000 &&
            ([e.a, e.b].some((id) => id === other.a || id === other.b) ||
              (command.court &&
                other.court === command.court &&
                other.venue === (command.venue || data.settings.venue))),
        );
        if (conflict)
          throw Error(
            "Schedule conflict with encounter " +
              conflict.number +
              ". Allow one hour between bookings for the same team or court.",
          );
      }
      Object.assign(e, {
        date: command.date,
        court: command.court,
        venue: command.venue || data.settings.venue,
        status: command.operation,
        updated: now,
        version: e.version + 1,
      });
      break;
    }
    case "rally":
    case "undo": {
      const e = current(data, command.id, command.version);
      const rubber = e.rubbers[command.index];
      if (e.status !== "live")
        throw Error("Start the encounter before updating its live score.");
      const active = e.rubbers.findIndex((r) => rubberWinner(r.score) === null);
      if (command.kind === "rally") {
        if (active !== command.index)
          throw Error(
            "Only the current unfinished rubber accepts rally points.",
          );
        if (!Number.isSafeInteger(rubber.score[command.side] + 1))
          throw Error("Rally score exceeds the supported integer range.");
      } else {
        const last = audit.at(-1);
        const event = last?.after as
          | { id?: string; version?: number; index?: number; side?: number }
          | undefined;
        if (
          last?.action !== "rally" ||
          event?.id !== e.id ||
          event.version !== e.version ||
          command.eventVersion !== e.version ||
          event.index !== command.index ||
          event.side !== command.side
        )
          throw Error("Only the last recorded rally can be undone.");
      }
      rubber.score[command.side] += command.kind === "rally" ? 1 : -1;
      e.version++;
      e.updated = now;
      entry.after = {
        id: e.id,
        version: e.version,
        index: command.index,
        side: command.side,
      };
      break;
    }
    case "score": {
      const e = current(data, command.id, command.version);
      if (e.status === "cancelled" || e.status === "postponed")
        throw Error("Reschedule this encounter before scoring.");
      if ((e.status === "complete") !== (command.mode === "correct"))
        throw Error("Published results require correction mode.");
      if (command.mode === "correct" && !command.reason?.trim())
        throw Error("Enter a reason for correcting the published result.");
      if (
        e.status === "live" &&
        ["draft", "live", "publish"].includes(command.mode) &&
        e.rubbers.some((r) => {
          const next = command.rubbers.find((n) => n.category === r.category)!;
          return (
            rubberWinner(r.score) !== null &&
            next &&
            String(r.score) !== String(next.score)
          );
        }) &&
        !command.reason?.trim()
      )
        throw Error("Enter a correction reason to change a finished rubber.");
      validateRubbers(data, e, command.rubbers);
      const result = summary(command.rubbers);
      const publish = command.mode === "publish" || command.mode === "correct";
      if (publish && !result.complete)
        throw Error("All five rubbers need valid completed scores.");
      entry.before = structuredClone(e);
      entry.reason = command.reason;
      e.rubbers = command.rubbers;
      if (command.mode === "live" && !e.started) e.started = now;
      e.status = publish
        ? "complete"
        : command.mode === "live" || e.status === "live"
          ? "live"
          : "scheduled";
      e.updated = now;
      e.version++;
      entry.after = structuredClone(e);
      if (publish && e.stage === "league")
        verifySeeds(data, original, command.resetKnockouts);
      if (publish && e.stage === "semi") advance(data, command.resetKnockouts);
      if (publish && e.stage === "final") data.settings.status = "complete";
      break;
    }
    case "qualify": {
      if (!leagueComplete(data) || data.seeds.length)
        throw Error(
          "Complete all 21 league encounters before confirming the bracket.",
        );
      const rows = standings(data);
      if (new Set(command.seeds).size !== 4)
        throw Error("Choose four different qualifying teams.");
      const tied = rows
        .slice(0, 4)
        .some(
          (r, i) =>
            rows[i + 1] && !compare(r, rows[i + 1], data.settings.tieBreakers),
        );
      if (tied && !command.reason.trim())
        throw Error("Record the decision for the competitive tie.");
      for (let i = 0; i < 4; i++) {
        const chosen = rows.find((r) => r.team.id === command.seeds[i]);
        if (!chosen || compare(chosen, rows[i], data.settings.tieBreakers))
          throw Error("Seeds may only be reordered within a competitive tie.");
      }
      data.seeds = command.seeds;
      const [a, b, c, d] = data.seeds;
      data.encounters.push(
        newEncounter(a, d, "semi", 8, 22),
        newEncounter(b, c, "semi", 8, 23),
      );
      entry.reason = command.reason;
      entry.after = data.seeds;
      break;
    }
    case "team": {
      const t = command.team;
      const existing = data.teams.find((e) => e.id === t.id);
      const used = data.encounters.some((e) => e.a === t.id || e.b === t.id);
      if (used && (command.remove || !t.active))
        throw Error("A team with encounters must stay active for this season.");
      if (command.remove) {
        if (data.players.some((p) => p.team === t.id))
          throw Error("Remove or transfer the roster first.");
        data.teams = data.teams.filter((e) => e.id !== t.id);
        break;
      }
      if (t.active && !existing?.active && teamIds.size >= 7)
        throw Error("Only seven active teams are allowed.");
      if (
        data.teams.some(
          (e) => e.id !== t.id && e.name.toLowerCase() === t.name.toLowerCase(),
        )
      )
        throw Error("This team name is already in use.");
      if (
        t.captain &&
        !data.players.some(
          (p) => p.id === t.captain && p.team === t.id && p.active,
        )
      )
        throw Error("Select an active player from this roster as captain.");
      upsert(data.teams, t);
      break;
    }
    case "player": {
      const p = command.player;
      const prior = data.players.find((item) => item.id === p.id);
      const used = data.encounters.some((e) =>
        e.rubbers.some((r) => r.players.flat().includes(p.id)),
      );
      if (!data.teams.some((t) => t.id === p.team))
        throw Error("Choose a valid team.");
      if (used && (command.remove || prior?.team !== p.team))
        throw Error(
          "Keep the historical roster link. You can mark this player inactive.",
        );
      if (command.remove)
        data.players = data.players.filter((item) => item.id !== p.id);
      else upsert(data.players, p);
      for (const team of data.teams)
        if (
          team.captain === p.id &&
          (command.remove || team.id !== p.team || !p.active)
        )
          delete team.captain;
      break;
    }
    case "announcement":
      upsert(data.announcements, command.announcement);
      break;
    case "settings": {
      if (new Set(command.settings.tieBreakers).size !== 4)
        throw Error("Use each tie-breaker exactly once.");
      if (command.settings.end && command.settings.start > command.settings.end)
        throw Error("The end date must be on or after the start date.");
      if (
        data.seeds.length &&
        String(data.settings.tieBreakers) !==
          String(command.settings.tieBreakers)
      )
        throw Error(
          "Tie-breaker order is locked after semifinal qualification.",
        );
      data.settings = command.settings as Settings;
      break;
    }
    case "adjust": {
      if (!teamIds.has(command.team)) throw Error("Choose an active team.");
      data.adjustments.push({
        team: command.team,
        amount: command.amount,
        reason: command.reason,
      });
      verifySeeds(data, original, command.resetKnockouts);
      entry.reason = command.reason;
      entry.after = data.adjustments.at(-1);
      break;
    }
    case "import": {
      if (data.seeds.length)
        throw Error(
          "Import historical results before semifinal qualification.",
        );
      const pairs = new Set(data.encounters.map((e) => pairing(e.a, e.b)));
      for (const record of command.records) {
        const pair = pairing(record.a, record.b);
        if (
          record.a === record.b ||
          !teamIds.has(record.a) ||
          !teamIds.has(record.b) ||
          pairs.has(pair)
        )
          throw Error(
            "Each historical result needs a unique pairing of active teams. Import before generating fixtures.",
          );
        const e = newEncounter(record.a, record.b, "league", 0, 0);
        validateRubbers(data, e, record.rubbers);
        if (!summary(record.rubbers).complete)
          throw Error(
            "Historical records require five verified finished scores.",
          );
        data.encounters.push({
          ...e,
          rubbers: record.rubbers,
          status: "complete",
          updated: now,
        });
        pairs.add(pair);
      }
      entry.reason = command.reason;
      entry.after = { count: command.records.length };
      break;
    }
    case "reset":
    case "season": {
      if (
        command.confirmation !==
        (command.kind === "reset" ? "RESET NBPL" : "NEW SEASON")
      )
        throw Error("Type the exact confirmation phrase.");
      if (
        command.kind === "season" &&
        (!command.season || command.season === data.settings.season)
      )
        throw Error("Enter a different season name.");
      entry.before = structuredClone(data);
      data.encounters = [];
      data.adjustments = [];
      data.seeds = [];
      data.byes = [];
      data.announcements = [];
      data.settings = {
        ...data.settings,
        season: command.season || data.settings.season,
        status: "upcoming",
        start: "",
        end: "",
      };
      break;
    }
  }
  data.updated = now;
  return { data, entry };
}
