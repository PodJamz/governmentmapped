#!/usr/bin/env node
/**
 * Regression script for the /ask intent matchers. Boots tsx programmatically
 * so the TypeScript matcher pipeline can be imported in-process without a
 * separate build step. Loads the @/ alias via tsconfig.
 *
 * Usage:  pnpm test:ask
 */
import { spawnSync } from "node:child_process";
import { fileURLToPath } from "node:url";
import { resolve, dirname } from "node:path";

const here = dirname(fileURLToPath(import.meta.url));
const runnerPath = resolve(here, "test-ask-intents.runner.ts");

const result = spawnSync(
  process.execPath,
  ["--import", "tsx", runnerPath],
  { stdio: "inherit" },
);

process.exit(result.status ?? 1);
