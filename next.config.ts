import { withBotId } from "botid/next/config";
import type { NextConfig } from "next";
import { withWorkflow } from "workflow/next";
import { assertProductionEnv } from "./lib/env/production-guards";
import { getSupportEmail } from "./lib/site/config";

// Fail the production build, not just the boot, when the env is unsafe.
assertProductionEnv();

const nextConfig: NextConfig = {
  reactStrictMode: true,
  env: { NEXT_PUBLIC_SUPPORT_EMAIL: getSupportEmail() },
  // Lets the e2e signed-out dev server run beside the main one without both
  // writing `.next` (see playwright.config.ts).
  distDir: process.env.NEXT_DIST_DIR || ".next",
};

// `withWorkflow` compiles the "use workflow" / "use step" directives in
// `lib/workflows/` and emits the queue-triggered flow route under
// `app/.well-known/workflow/` (see README → "Background jobs"). `withBotId`
// adds the rewrites that proxy BotID's client script through our origin so
// ad blockers cannot strip it (which would make every sign-up look like a bot).
export default withBotId(withWorkflow(nextConfig));
