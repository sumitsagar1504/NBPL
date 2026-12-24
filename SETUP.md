# NBPL Setup

## 1. Install and configure

Install Node.js 22 or newer. Open a terminal in the project folder and run `npm ci`. Copy `.env.example` to `.env.local`.

Create a Supabase project. Open its SQL Editor, paste the contents of `supabase/migrations/001_nbpl.sql`, and run it once. The transaction creates private tournament tables, the public read-only Realtime signal, and the public image bucket with admin-only uploads.

In `.env.local`, set the following values.

| Variable                               | Value                                                                                                    |
| -------------------------------------- | -------------------------------------------------------------------------------------------------------- |
| `NEXT_PUBLIC_SUPABASE_URL`             | Supabase Project URL                                                                                     |
| `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY` | Supabase publishable key                                                                                 |
| `DATABASE_URL`                         | Supabase PostgreSQL connection URI. Use the transaction pooler for Vercel and include `sslmode=require`. |
| `NEXT_PUBLIC_SITE_URL`                 | `http://localhost:3000` for local testing, or your HTTPS production origin                               |

Keep the database URI server-side. Keep `.env.local` out of Git. Percent-encode special characters in the database password if you insert it in the URI manually.

## 2. Create the authorized administrator

1. Open Supabase Authentication → Users. Add one administrator using their email and a strong unique password, and confirm their email when creating the user.
2. Copy the new Auth user’s UUID from the Users table.
3. Run this statement in the SQL Editor after replacing the example text with the exact UUID.

```sql
insert into nbpl_private.admin_users (user_id)
values ('REPLACE_WITH_AUTH_USER_UUID'::uuid);
```

4. In Authentication settings, disable public user sign-ups. Set the Site URL and allow the exact recovery callback URL, such as `http://localhost:3000/auth/confirm`.
5. For recovery across devices, the Auth recovery email template can direct the user to `{{ .RedirectTo }}?token_hash={{ .TokenHash }}`. Otherwise the PKCE code flow expects the browser that requested recovery.
6. Run `npm run dev`, open `/admin/login`, and sign in. The app checks the single UUID stored in `nbpl_private.admin_users` on every mutation.

The default seven teams are present on initial page load and are persisted with the first administrative write. Start a fresh tournament by generating its 21 league fixtures, then enter schedules and rosters. Use **Settings → Archive and start a new season** after exporting the prior season. The configured database retains archived season records, and its new active season carries forward the roster and branding.

## 3. Realtime and media

The migration adds `public.nbpl_updates` to the `supabase_realtime` publication. Enable Postgres Changes for the project and confirm the table is present in the publication. Keep the public read policy. The app refreshes public data after transaction commits and polls if the connection drops.

The `nbpl-media` Storage bucket accepts PNG, JPEG, WebP and AVIF images up to 5 MB. Upload from the team, player or tournament settings screen. Uploaded images are public. Only the authorized UUID can upload.

## 4. Historical data

The public **Points Table → Historical snapshot** link shows the supplied aggregate snapshot. It lives in `lib/seed.ts` as display data and does not enter the scoring database. The aggregate snapshot does not identify pairings or rubber scores.

To import verified historical results, go to **Admin → Fixtures → Import verified historical results** before fixture generation. Provide a JSON array with one object per actual encounter. Each object needs two team IDs and five rubbers with real scores. Each rubber uses `category`, `score` and `players`, where empty player arrays are allowed. The dashboard lists team IDs. Record the source in the reason field. The importer checks unique pairings and valid completed scores. Generate remaining fixtures afterwards.

Required categories are `Doubles 1`, `Doubles 2`, `Doubles 3`, `Singles 1` and `Singles 2`. JSON structure for one rubber: `{"category":"Doubles 1","score":[15,13],"players":[[],[]]}`.

## 5. Backups and corrections

Use **Admin → Exports** to save the active tournament JSON, and enable database backups for the live project. Published corrections require a reason. If the correction changes a pairing in a downstream stage that has started, explicitly confirm resetting affected knockout encounters. The audit log retains the original encounter or season state.
