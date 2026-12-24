import { defineConfig } from "@playwright/test";
export default defineConfig({
  testDir: "./e2e",
  fullyParallel: false,
  workers: 1,
  timeout: 90_000,
  use: {
    baseURL: "http://127.0.0.1:3102",
    launchOptions: {
      executablePath: process.env.NBPL_CHROMIUM_PATH || undefined,
    },
  },
  webServer: {
    command: "npm run dev -- --hostname 127.0.0.1 --port 3102",
    url: "http://127.0.0.1:3102",
    timeout: 90_000,
    reuseExistingServer: false,
    env: {
      NBPL_DIST_DIR: ".next-e2e",
      NBPL_E2E: "1",
      NEXT_PUBLIC_SUPABASE_URL: "",
      NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY: "",
      DATABASE_URL: "",
    },
  },
});
