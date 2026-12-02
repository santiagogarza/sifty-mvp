import { execFileSync } from "node:child_process";
import { defineConfig, devices } from "@playwright/test";

const BASE_URL = process.env.PLAYWRIGHT_BASE_URL ?? "http://localhost:3000";
// Auth on, signed out: landing and auth pages for the a11y suite. With auth
// bypassed, `/` redirects into the app, so they need their own server.
const SIGNED_OUT_URL = process.env.PLAYWRIGHT_SIGNED_OUT_URL ?? "http://localhost:3100";

// Cloud Agent egress resets TLS to storage.googleapis.com, so Playwright cannot
// download Chrome for Testing on the VM. Use the image's Google Chrome when it
// is on PATH; CI and laptops have no such binary and keep Playwright's Chromium.
function systemChrome(): string | undefined {
  try {
    return execFileSync("which", ["google-chrome"], { encoding: "utf8" }).trim() || undefined;
  } catch {
    return undefined;
  }
}

const executablePath = systemChrome();

// CI runs `pnpm build` first and serves that build: under `next dev` every
// route compiles on its first hit, which parallel workers race against 10 s
// expects. Both servers share the one build because the auth bypass is read
// at runtime. Locally, `next dev` keeps hot reload; the signed-out server then
// builds into its own dir so the two don't both write `.next`.
const serve = process.env.CI ? "start" : "dev";

export default defineConfig({
  testDir: "./tests/e2e",
  timeout: 60_000,
  expect: { timeout: 10_000 },
  fullyParallel: true,
  forbidOnly: !!process.env.CI,
  retries: process.env.CI ? 2 : 0,
  reporter: process.env.CI ? "github" : "list",
  use: {
    baseURL: BASE_URL,
    trace: "retain-on-failure",
  },
  projects: [
    // First-run onboarding must see the bypass user before any other test
    // touches the workspace, so it runs first and alone; the smoke suite
    // waits for it. The test skips itself against a non-pristine server.
    {
      name: "onboarding",
      testMatch: /onboarding\.spec\.ts/,
      use: {
        ...devices["Desktop Chrome"],
        ...(executablePath ? { launchOptions: { executablePath } } : {}),
      },
    },
    {
      name: "chromium",
      testIgnore: /(onboarding|a11y)\.spec\.ts/,
      dependencies: ["onboarding"],
      use: {
        ...devices["Desktop Chrome"],
        ...(executablePath ? { launchOptions: { executablePath } } : {}),
      },
    },
    // Serves its own data through route interception, so it can run beside
    // the smoke suite; it only waits for onboarding's pristine workspace.
    {
      name: "a11y",
      testMatch: /a11y\.spec\.ts/,
      dependencies: ["onboarding"],
      use: {
        ...devices["Desktop Chrome"],
        ...(executablePath ? { launchOptions: { executablePath } } : {}),
      },
    },
  ],
  webServer: process.env.PLAYWRIGHT_BASE_URL
    ? undefined
    : [
        {
          command: `pnpm ${serve} --port ${new URL(BASE_URL).port || 3000}`,
          url: BASE_URL,
          reuseExistingServer: !process.env.CI,
          timeout: 120_000,
          env: {
            ...process.env,
            // Every smoke test shares one bypass user, and triage requests
            // count against a persistent per-user window. Keep the cap high
            // enough that the burst test can't starve the functional tests
            // running in parallel (it skips itself when no 429 is observed;
            // limiter semantics are covered by unit tests).
            RATELIMIT_TRIAGE_PER_MIN: process.env.RATELIMIT_TRIAGE_PER_MIN ?? "200",
          },
        },
        {
          command: `pnpm ${serve} --port ${new URL(SIGNED_OUT_URL).port}`,
          url: SIGNED_OUT_URL,
          reuseExistingServer: !process.env.CI,
          timeout: 120_000,
          env: {
            ...process.env,
            ...(serve === "dev" ? { NEXT_DIST_DIR: ".next-signed-out" } : {}),
            SIFTY_DISABLE_AUTH: "",
            BETTER_AUTH_URL: SIGNED_OUT_URL,
            BETTER_AUTH_SECRET:
              process.env.BETTER_AUTH_SECRET ??
              "e2e-signed-out-secret-not-for-production-0123456789",
          },
        },
      ],
});
