# Deploy NBPL

1. Run the checks in [TESTING.md](TESTING.md). Finish [SETUP.md](SETUP.md) in the deployment Supabase project and disable sign-ups.
2. Create an empty GitHub repository. From the source folder, run the following commands with your repository URL. Review the staged files before making the first commit.

```bash
git init
git add .
git status
git commit -m "Add NBPL tournament platform"
git branch -M main
git remote add origin https://github.com/YOUR_ACCOUNT/YOUR_REPO.git
git push -u origin main
```

3. In Vercel, import the GitHub repository. Select Next.js and a supported Node.js version at least 22. Use the project root and default Next.js build command.
4. Add the four variables listed in [SETUP.md](SETUP.md). Add the Supabase transaction pooler URI as a server-only variable. Use separate credentials and data for preview deployments if granting write access there.
5. Deploy. Confirm that the public homepage loads, the administrator signs in, and a live test encounter updates in a second browser session. Use a staging project for published test scores.
6. In the Vercel project, open Settings → Domains and add the custom domain. At your DNS provider, apply the exact records shown for that domain in Vercel. After verification, update `NEXT_PUBLIC_SITE_URL`, redeploy, and update Supabase Authentication Site URL and the exact recovery redirect allow-list.
7. Test password recovery, uploads, Realtime, and sharing on the deployed HTTPS URL.

Treat the project database URI as a privileged secret. Rotate it if exposed. Private tournament tables sit outside the Data API, and the public app only receives published result scores and live encounters. Supabase RLS denies direct writes by both unauthenticated visitors and normal authenticated sessions. Server actions perform authorized PostgreSQL transactions.
