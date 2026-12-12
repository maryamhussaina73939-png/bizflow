import { defineConfig, devices } from "@playwright/test";
export default defineConfig({
  testDir: "./tests", timeout: 30_000, retries: process.env.CI ? 1 : 0, workers: 1, reporter: [["list"], ["html", { open: "never" }]],
  use: { baseURL: "http://localhost:5173", trace: "retain-on-failure" },
  projects: [{ name: "chromium", use: { ...devices["Desktop Chrome"] } }],
  // Starts the API and the Vite dev server (which proxies /api). Requires a migrated + seeded database.
  webServer: [
    { command: "npm run dev --prefix ../server", url: "http://localhost:4000/api/health", reuseExistingServer: !process.env.CI, timeout: 60_000 },
    { command: "npm run dev --prefix ../client", url: "http://localhost:5173", reuseExistingServer: !process.env.CI, timeout: 60_000 },
  ],
});
