#!/usr/bin/env node
// Runs the Stryker mutation gate (unit and component tests kill mutants) in a
// disposable copy of the project under the OS temp directory, so in-place
// mutation (Stryker's backups and setup files) leaves nothing in the project.
// Usage: node scripts/mutation.mjs stryker.config.json
import { spawnSync } from "node:child_process";
import { cpSync, mkdirSync, mkdtempSync, rmSync, symlinkSync } from "node:fs";
import { tmpdir } from "node:os";
import { join, relative, resolve, sep } from "node:path";

const SKIP = new Set([".git", "node_modules", "dist", "coverage", "reports", ".stryker-tmp"]);
const root = resolve(import.meta.dirname, "..");
const config = process.argv[2];
if (config !== "stryker.config.json") {
  console.error("usage: node scripts/mutation.mjs stryker.config.json");
  process.exit(2);
}

const copy = mkdtempSync(join(tmpdir(), "vite-mutation-"));
let status = 1;
try {
  cpSync(root, copy, { recursive: true, filter: (path) => !SKIP.has(relative(root, path).split(sep)[0]) });
  symlinkSync(join(root, "node_modules"), join(copy, "node_modules"), "dir");
  // Temp files of the tests (also those of workers killed on a timeout) go inside the copy.
  const tmp = join(copy, ".tmp");
  mkdirSync(tmp);
  const stryker = join(copy, "node_modules", ".bin", "stryker");
  const env = { ...process.env, TMPDIR: tmp, TMP: tmp, TEMP: tmp };
  status = spawnSync(stryker, ["run", config], { cwd: copy, stdio: "inherit", env }).status ?? 1;
} finally {
  rmSync(copy, { recursive: true, force: true });
}
process.exitCode = status;
