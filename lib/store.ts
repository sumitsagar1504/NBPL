import "server-only";
import { createServerClient } from "@supabase/ssr";
import { cookies } from "next/headers";
import { Pool, type PoolClient } from "pg";
import { mkdir, readFile, rename, writeFile } from "node:fs/promises";
import path from "node:path";
import { seed } from "./seed";
import { execute } from "./mutations";
import type { Audit, Data, Encounter, Rubber } from "./tournament";

const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
const key = process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY;
const db =
  process.env.DATABASE_URL ||
  process.env.POSTGRES_URL ||
  process.env.POSTGRES_PRISMA_URL;
export const configured = Boolean(url && key && db);
export const demo = !configured;
const demoWritable = demo && process.env.NODE_ENV === "development";
export const localAdmin = demoWritable;
let pool: Pool | undefined;
const database = () => {
  if (pool) return pool;
  const conn = new URL(db!);
  const sslDisable = conn.searchParams.get("sslmode") === "disable";
  if (!sslDisable && conn.searchParams.has("sslmode")) {
    conn.searchParams.set("uselibpqcompat", "true");
  }
  return (pool = new Pool({
    connectionString: conn.toString(),
    max: 3,
    ...(sslDisable ? {} : { ssl: { rejectUnauthorized: false } }),
  }));
};
const localPath = path.join(
  process.cwd(),
  ".nbpl",
  process.env.NBPL_E2E === "1" ? "e2e.json" : "data.json",
);
type Stored = { data: Data; audit: Audit[]; requests: string[] };
export async function auth() {
  if (!url || !key) throw Error("Supabase Auth is not configured.");
  const jar = await cookies();
  return createServerClient(url, key, {
    cookies: {
      getAll: () => jar.getAll(),
      setAll(items) {
        try {
          items.forEach(({ name, value, options }) =>
            jar.set(name, value, options),
          );
        } catch {
          /* Read-only server render. */
        }
      },
    },
  });
}
export async function adminId() {
  if (demoWritable) return "local-demo";
  if (!configured) return null;
  const supabase = await auth();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) return null;
  const { data } = await supabase.rpc("nbpl_is_admin");
  return data === true ? user.id : null;
}
async function localRead(): Promise<Stored> {
  try {
    return JSON.parse(await readFile(localPath, "utf8"));
  } catch (error) {
    if ((error as NodeJS.ErrnoException).code !== "ENOENT") throw error;
    return { data: structuredClone(seed), audit: [], requests: [] };
  }
}
async function load(
  client: PoolClient,
  withAudit = true,
): Promise<Stored & { id: string | null }> {
  const t = (
    await client.query("select * from nbpl_private.tournaments where active")
  ).rows[0];
  if (!t)
    return { data: structuredClone(seed), audit: [], requests: [], id: null };
  const data: Data = {
    settings: t.settings,
    seeds: t.seeds,
    byes: t.byes,
    updated: t.updated_at.toISOString(),
    teams: [],
    players: [],
    encounters: [],
    announcements: [],
    adjustments: [],
  };
  for (const [key, table] of [
    ["teams", "teams"],
    ["players", "players"],
    ["encounters", "encounters"],
    ["announcements", "announcements"],
    ["adjustments", "standings_adjustments"],
  ] as const) {
    const rows = await client.query(
      "select payload from nbpl_private." + table + " where tournament_id=$1",
      [t.id],
    );
    Object.assign(data, { [key]: rows.rows.map((r) => r.payload) });
  }
  const rubbers = (
    await client.query(
      "select * from nbpl_private.rubbers where tournament_id=$1 order by position",
      [t.id],
    )
  ).rows;
  const links = (
    await client.query(
      "select * from nbpl_private.rubber_players where tournament_id=$1 order by slot",
      [t.id],
    )
  ).rows;
  const encounters = new Map(
    data.encounters.map((e) => [
      e.id,
      Object.assign(e, { rubbers: [] as Rubber[] }),
    ]),
  );
  for (const r of rubbers) {
    const players: [string[], string[]] = [[], []];
    for (const p of links)
      if (p.encounter_id === r.encounter_id && p.position === r.position)
        players[p.side as 0 | 1].push(p.player_id);
    encounters
      .get(r.encounter_id)!
      .rubbers.push({
        category: r.category as Rubber["category"],
        score: [Number(r.score_a), Number(r.score_b)],
        players,
      });
  }
  if (!withAudit) return { id: t.id, data, audit: [], requests: [] };
  const log = await client.query(
    "select payload from (select sequence,payload from nbpl_private.audit_logs where tournament_id=$1 order by sequence desc limit 100) recent order by sequence",
    [t.id],
  );
  return {
    id: t.id,
    data,
    audit: log.rows.map((row) => row.payload),
    requests: [],
  };
}
async function withClient<T>(
  work: (client: PoolClient) => Promise<T>,
  readOnly = false,
) {
  const client = await database().connect();
  try {
    await client.query(
      readOnly ? "begin isolation level repeatable read read only" : "begin",
    );
    if (!readOnly)
      await client.query("select pg_advisory_xact_lock(815475221)");
    const result = await work(client);
    await client.query("commit");
    return result;
  } catch (error) {
    await client.query("rollback");
    throw error;
  } finally {
    client.release();
  }
}
export async function readAdmin(): Promise<Stored> {
  if (!(await adminId()))
    throw Error("Administrator authorization is required.");
  return demo ? localRead() : withClient(load, true);
}
export async function readPublic(): Promise<Data> {
  const { data } = demo
    ? demoWritable
      ? await localRead()
      : { data: seed }
    : await withClient((client) => load(client, false), true);
  const now = Date.now();
  return {
    ...data,
    adjustments: data.adjustments.map((a) => ({ ...a, reason: "" })),
    announcements: data.announcements.filter(
      (a) => a.published && (!a.expires || Date.parse(a.expires) > now),
    ),
    encounters: data.encounters.map((e) =>
      e.status === "complete" || e.status === "live"
        ? e
        : {
            ...e,
            rubbers: e.rubbers.map((r) => ({
              ...r,
              score: [0, 0],
              players: [[], []],
            })),
          },
    ),
  };
}
async function storeRecords(
  client: PoolClient,
  id: string,
  before: Data,
  data: Data,
) {
  const lists = [
    ["teams", before.teams, data.teams],
    ["players", before.players, data.players],
    ["announcements", before.announcements, data.announcements],
    ["encounters", before.encounters, data.encounters],
  ] as const;
  for (const [table, prior, next] of [...lists].reverse()) {
    const keys = new Set(next.map((item) => item.id));
    for (const item of prior)
      if (!keys.has(item.id))
        await client.query(
          "delete from nbpl_private." +
            table +
            " where tournament_id=$1 and id=$2",
          [id, item.id],
        );
  }
  for (const [table, prior, next] of lists) {
    const index = new Map(prior.map((item) => [item.id, JSON.stringify(item)]));
    for (const record of next) {
      if (index.get(record.id) === JSON.stringify(record)) continue;
      const payload = { ...record, rubbers: undefined };
      await client.query(
        "insert into nbpl_private." +
          table +
          "(tournament_id,id,payload) values($1,$2,$3) on conflict(tournament_id,id) do update set payload=excluded.payload",
        [id, record.id, payload],
      );
      if (table !== "encounters") continue;
      const e = record as Encounter;
      await client.query(
        "delete from nbpl_private.rubbers where tournament_id=$1 and encounter_id=$2",
        [id, e.id],
      );
      for (const [position, r] of e.rubbers.entries()) {
        await client.query(
          "insert into nbpl_private.rubbers values($1,$2,$3,$4,$5,$6)",
          [id, e.id, position, r.category, ...r.score],
        );
        for (const [side, players] of r.players.entries())
          for (const [slot, p] of players.entries())
            await client.query(
              "insert into nbpl_private.rubber_players values($1,$2,$3,$4,$5,$6)",
              [id, e.id, position, side, p, slot],
            );
      }
    }
  }
  if (JSON.stringify(before.adjustments) !== JSON.stringify(data.adjustments)) {
    await client.query(
      "delete from nbpl_private.standings_adjustments where tournament_id=$1",
      [id],
    );
    for (const adjustment of data.adjustments)
      await client.query(
        "insert into nbpl_private.standings_adjustments(tournament_id,payload) values($1,$2)",
        [id, adjustment],
      );
  }
}
let queue = Promise.resolve();
export async function mutate(input: unknown, requestId: string) {
  const actor = await adminId();
  if (!actor) throw Error("Administrator authorization is required.");
  if (!/^[0-9a-f-]{36}$/i.test(requestId))
    throw Error("Invalid request token.");
  if (demo) {
    const operation = queue.then(async () => {
      const stored = await localRead();
      if (stored.requests.includes(requestId)) return;
      const { data, entry } = execute(stored.data, input, stored.audit);
      await mkdir(path.dirname(localPath), { recursive: true });
      await writeFile(
        localPath + ".tmp",
        JSON.stringify({
          data,
          audit: [...stored.audit, entry],
          requests: [...stored.requests, requestId],
        }),
      );
      await rename(localPath + ".tmp", localPath);
    });
    queue = operation.catch(() => {});
    return operation;
  }
  return withClient(async (client) => {
    if (
      !(
        await client.query(
          "select 1 from nbpl_private.admin_users where user_id=$1",
          [actor],
        )
      ).rowCount
    )
      throw Error("Administrator authorization is required.");
    if (
      (
        await client.query(
          "select 1 from nbpl_private.audit_logs where request_id=$1",
          [requestId],
        )
      ).rowCount
    )
      return;
    const original = await load(client);
    const { data, entry } = execute(original.data, input, original.audit);
    let tournament = original.id;
    if (tournament && entry.action === "season") {
      await client.query(
        "update nbpl_private.tournaments set active=false,settings=jsonb_set(settings,'{status}','\"archived\"') where id=$1",
        [tournament],
      );
      tournament = null;
    }
    if (!tournament)
      tournament = (
        await client.query(
          "insert into nbpl_private.tournaments(settings) values($1) returning id",
          [data.settings],
        )
      ).rows[0].id as string;
    await storeRecords(
      client,
      tournament,
      original.id === tournament ? original.data : { ...seed, teams: [] },
      data,
    );
    await client.query(
      "update nbpl_private.tournaments set settings=$2,seeds=$3,byes=$4,updated_at=$5 where id=$1",
      [
        tournament,
        data.settings,
        JSON.stringify(data.seeds),
        JSON.stringify(data.byes),
        data.updated,
      ],
    );
    await client.query(
      "insert into nbpl_private.audit_logs(tournament_id,actor,request_id,payload) values($1,$2,$3,$4)",
      [tournament, actor, requestId, entry],
    );
    await client.query(
      "update public.nbpl_updates set changed_at=now() where id=true",
    );
  });
}
