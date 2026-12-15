/**
 * Composition root of the Node-side public-exposure check. The only Node module
 * that reads `process.env`. Never imported by the browser bundle.
 *   SECRETS_BACKEND=envfile|vault-shape (default envfile)
 *   SECRETS_FILE (default .env), SECRETS_ALLOWED_PATHS (comma list)
 *   language: --lang, then APP_LOCALE, LC_ALL, LANG
 * Relative paths resolve against `root` (the entry passes the working directory)
 * and are reported relative to it.
 */

import { readFileSync, readdirSync } from "node:fs";
import { join, relative, resolve } from "node:path";
import en from "../locales/en.json" with { type: "json" };
import es from "../locales/es.json" with { type: "json" };
import { DistDirectory } from "./adapters/distDirectory.ts";
import { EnvFileSecrets } from "./adapters/envFileSecrets.ts";
import { MemoryLocale } from "./adapters/memoryLocale.ts";
import { VaultShapeSecrets } from "./adapters/vaultShapeSecrets.ts";
import { AppError } from "./core/errors.ts";
import { publicVariables } from "./core/leaks.ts";
import type { Io } from "./publicEnvCli.ts";
import { runCli, splitLanguage } from "./publicEnvCli.ts";
import type { SecretsPort } from "./ports/secretsPort.ts";

type Env = Readonly<Record<string, string | undefined>>;

export const processIo: Io = {
  out: (line) => process.stdout.write(`${line}\n`),
  err: (line) => process.stderr.write(`${line}\n`),
};

const reader =
  (root: string) =>
  (path: string): string =>
    readFileSync(resolve(root, path), "utf8");

const lister =
  (root: string) =>
  (directory: string): string[] =>
    readdirSync(resolve(root, directory), { recursive: true, withFileTypes: true })
      .filter((entry) => entry.isFile())
      .map((entry) => relative(root, join(entry.parentPath, entry.name)));

export function composeSecrets(env: Env, io: Io, root: string): SecretsPort {
  const readText = reader(root);
  const backend = env.SECRETS_BACKEND ?? "envfile";
  const file = env.SECRETS_FILE ?? ".env";
  if (backend === "envfile") {
    return new EnvFileSecrets(file, readText);
  }
  if (backend === "vault-shape") {
    const allowed = (env.SECRETS_ALLOWED_PATHS ?? "")
      .split(",")
      .map((path) => path.trim())
      .filter((path) => path !== "");
    return new VaultShapeSecrets(file, allowed, readText, io.err);
  }
  throw new AppError("bad-input", "error.backend", { backend });
}

export function main(argv: readonly string[], io: Io, root: string): number {
  const env: Env = process.env;
  const { lang, rest } = splitLanguage(argv);
  const locale = new MemoryLocale({ en, es });
  const requested = [lang, env.APP_LOCALE, env.LC_ALL, env.LANG];
  locale.select(locale.negotiate(requested.filter((tag) => tag !== undefined)));
  return runCli(rest, {
    locale,
    io,
    secrets: () => composeSecrets(env, io, root),
    buildOutput: (directory) => new DistDirectory(directory, lister(root), reader(root)),
    publicVariables: publicVariables(env),
  });
}
