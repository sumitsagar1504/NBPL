# Verify NBPL

```bash
npm ci
npm run typecheck
npm run lint
npm test
npx playwright install chromium
npm run test:e2e
npm run build
```

To use system Chromium, set `NBPL_CHROMIUM_PATH=/path/to/chromium` for the Playwright command. Playwright runs a separate development server and demo store on port 3102, and verifies navigation, layout widths, match scoring, fixture generation, publication and CSV download.

Vitest covers rubber scores, points, fixture and league invariants, corrected results, stale updates, knockout progression and the independent historical snapshot. The database integration tests execute the migration using embedded PostgreSQL with minimal Supabase-compatible Auth and Storage fixtures. They verify privilege boundaries, the singleton administrator, league-pair uniqueness, and duplicate request constraints.

## Deployment acceptance checks

On a staging Supabase project, sign in as the authorized administrator and check that a second Auth user is denied. Test password recovery with a real email. Use a browser opened to the live scores page while an admin submits a rally from a separate tab. Confirm the Realtime signal updates the watching browser and that the updates resume after reconnecting. Upload an image and verify it appears in a shared PNG/PDF export. Verify timezone, SSL connection settings and URLs on the deployed domain.
