begin;
create schema if not exists nbpl_private;
revoke all on schema nbpl_private from public, anon, authenticated;
create table nbpl_private.tournaments (
 id uuid primary key default gen_random_uuid(),
 active boolean not null default true,
 settings jsonb not null,
 seeds jsonb not null default '[]',
 byes jsonb not null default '[]',
 updated_at timestamptz not null default now()
);
create unique index nbpl_active_tournament on nbpl_private.tournaments(active) where active;
create table nbpl_private.admin_users (
 singleton boolean primary key default true check(singleton),
 user_id uuid unique not null references auth.users(id) on delete cascade
);
create table nbpl_private.teams (
 tournament_id uuid references nbpl_private.tournaments(id) on delete cascade,
 id text,
 payload jsonb not null,
 primary key(tournament_id,id)
);
create table nbpl_private.players (
 tournament_id uuid not null,
 id text,
 payload jsonb not null,
 team_id text generated always as (payload->>'team') stored,
 primary key(tournament_id,id),
 foreign key(tournament_id,team_id) references nbpl_private.teams(tournament_id,id)
);
create table nbpl_private.encounters (
 tournament_id uuid not null,
 id uuid,
 payload jsonb not null,
 team_a text generated always as (payload->>'a') stored,
 team_b text generated always as (payload->>'b') stored,
 stage text generated always as (payload->>'stage') stored,
 status text generated always as (payload->>'status') stored,
 version integer generated always as ((payload->>'version')::integer) stored,
 primary key(tournament_id,id),
 foreign key(tournament_id,team_a) references nbpl_private.teams(tournament_id,id),
 foreign key(tournament_id,team_b) references nbpl_private.teams(tournament_id,id),
 check(team_a is not null and team_b is not null and team_a<>team_b),
 check(stage in ('league','semi','final')),
 check(status in ('scheduled','postponed','cancelled','live','complete')),
 check(version>=0)
);
create unique index nbpl_unique_pair on nbpl_private.encounters(tournament_id,least(team_a,team_b),greatest(team_a,team_b)) where stage='league';
create index nbpl_status on nbpl_private.encounters(tournament_id,status);
create table nbpl_private.rubbers (
 tournament_id uuid,
 encounter_id uuid,
 position integer check(position between 0 and 4),
 category text not null check(category in ('Doubles 1','Doubles 2','Doubles 3','Singles 1','Singles 2')),
 score_a bigint not null check(score_a>=0),
 score_b bigint not null check(score_b>=0),
 primary key(tournament_id,encounter_id,position),
 unique(tournament_id,encounter_id,category),
 foreign key(tournament_id,encounter_id) references nbpl_private.encounters(tournament_id,id) on delete cascade
);
create table nbpl_private.rubber_players (
 tournament_id uuid,
 encounter_id uuid,
 position integer,
 side integer check(side in (0,1)),
 player_id text,
 slot integer check(slot in (0,1)),
 primary key(tournament_id,encounter_id,position,side,slot),
 unique(tournament_id,encounter_id,position,player_id),
 foreign key(tournament_id,encounter_id,position) references nbpl_private.rubbers on delete cascade,
 foreign key(tournament_id,player_id) references nbpl_private.players(tournament_id,id)
);
create table nbpl_private.announcements (
 tournament_id uuid references nbpl_private.tournaments on delete cascade,
 id text,
 payload jsonb not null,
 primary key(tournament_id,id)
);
create table nbpl_private.standings_adjustments (
 id uuid primary key default gen_random_uuid(),
 tournament_id uuid not null references nbpl_private.tournaments on delete cascade,
 payload jsonb not null
);
create table nbpl_private.audit_logs (
 sequence bigint generated always as identity primary key,
 tournament_id uuid not null references nbpl_private.tournaments on delete cascade,
 actor uuid not null,
 request_id uuid not null unique,
 payload jsonb not null,
 created_at timestamptz not null default now()
);
create index nbpl_audit_tournament on nbpl_private.audit_logs(tournament_id,sequence desc);
create view nbpl_private.scoring_events as select * from nbpl_private.audit_logs where payload->>'action' in ('score','rally','undo');
create view nbpl_private.historical_imports as select * from nbpl_private.audit_logs where payload->>'action'='import';
do $$
declare t record;
begin
 for t in select tablename from pg_tables where schemaname='nbpl_private' loop
   execute format('alter table nbpl_private.%I enable row level security', t.tablename);
 end loop;
end $$;
revoke all on all tables in schema nbpl_private from public, anon, authenticated;
create table public.nbpl_updates (id boolean primary key default true check(id), changed_at timestamptz not null default now());
insert into public.nbpl_updates default values;
alter table public.nbpl_updates enable row level security;
revoke all on public.nbpl_updates from anon, authenticated;
grant select on public.nbpl_updates to anon, authenticated;
create policy nbpl_public_signal on public.nbpl_updates for select to anon, authenticated using(true);
alter publication supabase_realtime add table public.nbpl_updates;
create function public.nbpl_is_admin() returns boolean
 language sql security definer stable set search_path = '' as $$
 select exists(select 1 from nbpl_private.admin_users where user_id=auth.uid());
 $$;
revoke all on function public.nbpl_is_admin() from public;
grant execute on function public.nbpl_is_admin() to authenticated;
insert into storage.buckets(id,name,public,file_size_limit,allowed_mime_types)
values('nbpl-media','nbpl-media',true,5242880,array['image/png','image/jpeg','image/webp','image/avif']);
create policy nbpl_media_insert on storage.objects for insert to authenticated
 with check(bucket_id='nbpl-media' and public.nbpl_is_admin());
commit;

