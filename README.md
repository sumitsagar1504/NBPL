# Nalanda Badminton Premier League

NBPL is a Next.js tournament site for Bihar Sharif, Nalanda. The public site covers live scores, fixtures, results, teams, standings, statistics and a knockout bracket. Administrators manage the tournament from the protected dashboard.

## Run the local demo

Use Node.js 22 or newer and npm.

```bash
npm ci
npm run dev
```

Visit [http://localhost:3000](http://localhost:3000). For the development dashboard, open [http://localhost:3000/admin/login](http://localhost:3000/admin/login) and choose **Open demo dashboard**. Demo data stays in the ignored `.nbpl/data.json` file. The demo starts with seven teams and an empty fixture list. Use **Admin → Fixtures → Preview fixtures → Confirm fixture generation**. Choose an encounter in **Matches** or **Live Scoring**. The public points table also has a separate historical snapshot.

Run the demo on localhost. Production uses Supabase Auth and PostgreSQL. A production build without database credentials shows the empty public tournament and disables administrative sign-in.

## Project structure

| Path                   | Purpose                                                     |
| ---------------------- | ----------------------------------------------------------- |
| `app/(public)/`        | Public homepage, fixtures, scores, standings and team views |
| `app/admin/`           | Administrator sign-in, dashboard and score entry            |
| `app/actions.ts`       | Authorized server actions, sign-in, recovery and uploads    |
| `lib/tournament.ts`    | Scoring, fixture generation, rankings and league rules      |
| `lib/mutations.ts`     | Validated tournament commands, corrections and advancement  |
| `lib/store.ts`         | Transactional PostgreSQL and local development adapters     |
| `supabase/migrations/` | PostgreSQL schema, RLS, media and change notification       |
| `public/`              | Original NBPL marks, team crests and hero artwork           |
| `tests/` and `e2e/`    | Vitest and Playwright checks                                |

[Setup](SETUP.md) · [Deployment](DEPLOYMENT.md) · [Testing](TESTING.md)
