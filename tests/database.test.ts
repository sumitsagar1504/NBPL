import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { PGlite } from "@electric-sql/pglite";
import { readFile } from "node:fs/promises";
const db = new PGlite();
const first = "08147522-c7ab-41d8-9e53-8458a9779331",
  second = "08147522-c7ab-41d8-9e53-8458a9779332";
let tournament: string;
beforeAll(async () => {
  await db.exec(`
 create role anon;
 create role authenticated;
 create schema auth;
 create table auth.users(id uuid primary key);
 create function auth.uid() returns uuid language sql stable as
 $$select nullif(current_setting('request.jwt.claim.sub',true),'')::uuid$$;
 create schema storage;
 create table storage.buckets(id text primary key,name text,public boolean,file_size_limit int,allowed_mime_types text[]);
 create table storage.objects(bucket_id text,name text);
 alter table storage.objects enable row level security;
 grant usage on schema storage to authenticated;
 grant insert on storage.objects to authenticated;
 create publication supabase_realtime;
 `);
  const sql = await readFile("supabase/migrations/001_nbpl.sql", "utf8");
  await db.exec(sql);
  await db.query("insert into auth.users values ($1),($2)", [first, second]);
  await db.query("insert into nbpl_private.admin_users(user_id) values ($1)", [
    first,
  ]);
  tournament = (
    await db.query<{ id: string }>(
      "insert into nbpl_private.tournaments(settings) values('{}') returning id",
    )
  ).rows[0].id;
  await db.query(
    "insert into nbpl_private.teams values($1,'a','{}'),($1,'b','{}')",
    [tournament],
  );
}, 30_000);
afterAll(() => db.close());
describe("migration and access controls", () => {
  it("exposes a read-only public change signal while rejecting private data writes", async () => {
    await db.exec("set role anon");
    try {
      expect(
        (await db.query("select * from public.nbpl_updates")).rows,
      ).toHaveLength(1);
      await expect(
        db.exec("update public.nbpl_updates set changed_at=now()"),
      ).rejects.toThrow("permission denied");
      await expect(
        db.exec("select * from nbpl_private.tournaments"),
      ).rejects.toThrow("permission denied");
      await expect(
        db.exec("insert into nbpl_private.teams(payload) values('{}')"),
      ).rejects.toThrow("permission denied");
    } finally {
      await db.exec("reset role");
    }
  });
  it("only recognizes one UUID, protects storage and blocks direct writes even by that user", async () => {
    await expect(
      db.query("insert into nbpl_private.admin_users(user_id) values ($1)", [
        second,
      ]),
    ).rejects.toThrow(/duplicate key/);
    await db.exec("set role authenticated");
    try {
      await db.query("select set_config('request.jwt.claim.sub',$1,false)", [
        second,
      ]);
      expect(
        (await db.query("select public.nbpl_is_admin() as allowed")).rows[0],
      ).toEqual({ allowed: false });
      await expect(
        db.exec(
          "insert into storage.objects values('nbpl-media','denied.png')",
        ),
      ).rejects.toThrow(/row-level security/);
      await db.query("select set_config('request.jwt.claim.sub',$1,false)", [
        first,
      ]);
      expect(
        (await db.query("select public.nbpl_is_admin() as allowed")).rows[0],
      ).toEqual({ allowed: true });
      await db.exec(
        "insert into storage.objects values('nbpl-media','permitted.png')",
      );
      await expect(
        db.exec("update nbpl_private.tournaments set active=false"),
      ).rejects.toThrow("permission denied");
    } finally {
      await db.exec("reset role");
    }
  });
  it("enforces unique league pairings, foreign keys, versions and auditable request identity", async () => {
    const insert =
      "insert into nbpl_private.encounters(tournament_id,id,payload) values($1,gen_random_uuid(),$2)";
    await db.query(insert, [
      tournament,
      { a: "a", b: "b", stage: "league", status: "scheduled", version: 0 },
    ]);
    await expect(
      db.query(insert, [
        tournament,
        { a: "b", b: "a", stage: "league", status: "scheduled", version: 0 },
      ]),
    ).rejects.toThrow(/duplicate key/);
    await expect(
      db.query(insert, [
        tournament,
        {
          a: "a",
          b: "missing",
          stage: "semi",
          status: "scheduled",
          version: 0,
        },
      ]),
    ).rejects.toThrow(/foreign key/);
    await expect(
      db.query(insert, [
        tournament,
        { a: "a", b: "b", stage: "semi", status: "scheduled", version: -1 },
      ]),
    ).rejects.toThrow(/check constraint/);
    const req = crypto.randomUUID();
    const write =
      "insert into nbpl_private.audit_logs(tournament_id,actor,request_id,payload) values ($1,$2,$3,'{}')";
    await db.query(write, [tournament, first, req]);
    await expect(db.query(write, [tournament, first, req])).rejects.toThrow(
      /duplicate key/,
    );
  });
});
