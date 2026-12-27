import { defineConfig, devices } from "@playwright/test";

const API_PORT = 8123;
const UI_PORT = 5174;

export default defineConfig({
  testDir: "./tests",
  // The backend keeps documents in memory, so tests share one server and run serially.
  workers: 1,
  fullyParallel: false,
  retries: 0,
  reporter: [["list"], ["html", { open: "never" }]],
  use: {
    baseURL: `http://127.0.0.1:${UI_PORT}`,
    trace: "retain-on-failure",
    screenshot: "only-on-failure",
  },
  projects: [{ name: "chromium", use: { ...devices["Desktop Chrome"] } }],
  webServer: [
    {
      command: `../.venv/bin/python -m confidence_rag.api --port ${API_PORT}`,
      cwd: "../backend",
      // Keep e2e deterministic: the real LLM is replaced by mocked responses in the tests.
      env: { LLM_PROVIDER: "off" },
      url: `http://127.0.0.1:${API_PORT}/api/health`,
      reuseExistingServer: false,
      timeout: 30_000,
    },
    {
      command: `npm run dev -- --host 127.0.0.1 --port ${UI_PORT} --strictPort`,
      cwd: "../frontend",
      env: { BACKEND_URL: `http://127.0.0.1:${API_PORT}` },
      url: `http://127.0.0.1:${UI_PORT}`,
      reuseExistingServer: false,
      timeout: 60_000,
    },
  ],
});
