import { withBotId } from "botid/next/config";
import type { NextConfig } from "next";
import { withWorkflow } from "workflow/next";
import { assertProductionEnv } from "./lib/env/production-guards";

// Fail the production build, not just the boot, when the env is unsafe.
assertProductionEnv();

const nextConfig: NextConfig = {
  reactStrictMode: true,
  // Stop `next dev` from appending generated blocks to the repo's AGENTS.md.
  agentRules: false,
  experimental: {
    agentUpgrade: false,
  },
};

// `withWorkflow` compiles the "use workflow" / "use step" directives in
// `lib/workflows/` and emits the queue-triggered flow route under
// `app/.well-known/workflow/` (see README → "Background jobs"). `withBotId`
// adds the rewrites that proxy BotID's client script through our origin so
// ad blockers cannot strip it (which would make every sign-up look like a bot).
// `withWorkflow` must be outermost: it returns a phase function, which
// `withBotId` cannot wrap.
export default withWorkflow(withBotId(nextConfig));
