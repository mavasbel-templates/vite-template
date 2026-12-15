/**
 * Public-exposure CLI scenarios shared by the unit tier (CLI adapter over
 * in-memory files) and the e2e tier (real composition root over a temp dir).
 * Every value below is fake.
 */

import { describe, expect, it } from "vitest";

export interface CliCase {
  readonly name: string;
  readonly files: Readonly<Record<string, string>>;
  readonly env: Readonly<Record<string, string>>;
  readonly argv: readonly string[];
  readonly code: number;
  readonly out: readonly string[];
  readonly err: readonly string[];
  /** Exercises env-driven backend selection, which lives in the composition root. */
  readonly compositionOnly?: boolean;
}

export interface CliResult {
  readonly code: number;
  readonly out: readonly string[];
  readonly err: readonly string[];
}

export type CliRunner = (scenario: CliCase) => CliResult;

export const SECRETS_ENV = "API_TOKEN=example-token-not-real\nexport DB_PASSWORD=\"example-password-not-real\"\n";
export const VAULT = JSON.stringify({
  "app/api": { data: { data: { TOKEN: "example-vault-token-not-real" }, metadata: { version: 1 } } },
  "ops/admin": { data: { data: { ROOT: "example-root-not-real" }, metadata: { version: 1 } } },
});
const CLEAN_DIST = {
  "dist/index.html": '<div id="app"></div>',
  "dist/assets/app.js": "console.log('hello');",
};
const ENV_FILE = { SECRETS_FILE: "secrets.env" };
const VAULT_ENV = { SECRETS_BACKEND: "vault-shape", SECRETS_FILE: "vault.json", SECRETS_ALLOWED_PATHS: "app/api" };
const OK_EN = "check-public-env: ok (2 secrets, 0 public variables, 2 build files)";
const USAGE = "usage: check-public-env [--lang TAG] [--dist DIR] | [--lang TAG] secret NAME";

const base = { files: { "secrets.env": SECRETS_ENV, ...CLEAN_DIST }, env: ENV_FILE, argv: ["--dist", "dist"] };

export const POSITIVE: readonly CliCase[] = [
  { name: "envfile backend, clean build", ...base, code: 0, out: [OK_EN], err: [] },
  { name: "default dist directory", ...base, argv: [], code: 0, out: [OK_EN], err: [] },
  { name: "default backend and file", ...base, files: { ".env": SECRETS_ENV, ...CLEAN_DIST }, env: {}, code: 0, out: [OK_EN], err: [], compositionOnly: true },
  { name: "explicit envfile backend", ...base, env: { SECRETS_BACKEND: "envfile", ...ENV_FILE }, code: 0, out: [OK_EN], err: [], compositionOnly: true },
  { name: "masked long secret", ...base, argv: ["secret", "API_TOKEN"], code: 0, out: ["API_TOKEN=exam****"], err: [] },
  { name: "masked secret of nine characters", ...base, files: { "secrets.env": "K=short1234" }, argv: ["secret", "K"], code: 0, out: ["K=shor****"], err: [] },
  { name: "masked secret of eight characters", ...base, files: { "secrets.env": "K=short123" }, argv: ["secret", "K"], code: 0, out: ["K=****"], err: [] },
  {
    name: "--lang es",
    ...base,
    argv: ["--lang", "es", "--dist", "dist"],
    code: 0,
    out: ["check-public-env: correcto (2 secretos, 0 variables públicas, 2 archivos generados)"],
    err: [],
  },
  { name: "--lang wins over APP_LOCALE", ...base, env: { ...ENV_FILE, APP_LOCALE: "es" }, argv: ["--lang", "en"], code: 0, out: [OK_EN], err: [] },
  {
    name: "LANG with encoding selects Spanish",
    ...base,
    env: { ...ENV_FILE, LANG: "es_MX.UTF-8" },
    argv: [],
    code: 0,
    out: ["check-public-env: correcto (2 secretos, 0 variables públicas, 2 archivos generados)"],
    err: [],
  },
  {
    name: "LC_ALL selects Spanish when APP_LOCALE is unset",
    ...base,
    env: { ...ENV_FILE, LC_ALL: "es_ES.UTF-8", LANG: "en_US.UTF-8" },
    code: 0,
    out: ["check-public-env: correcto (2 secretos, 0 variables públicas, 2 archivos generados)"],
    err: [],
  },
  { name: "APP_LOCALE wins over LANG", ...base, env: { ...ENV_FILE, APP_LOCALE: "en", LANG: "es" }, code: 0, out: [OK_EN], err: [] },
  { name: "unsupported language falls back to English", ...base, env: { ...ENV_FILE, LANG: "C.UTF-8" }, code: 0, out: [OK_EN], err: [] },
  {
    name: "public variables without secrets are counted",
    ...base,
    env: { ...ENV_FILE, VITE_CONTENT_URL: "https://content.example.invalid/faq.json", OTHER: "x" },
    code: 0,
    out: ["check-public-env: ok (2 secrets, 1 public variables, 2 build files)"],
    err: [],
  },
  {
    name: "empty secret values are never matched",
    ...base,
    files: { "secrets.env": "EMPTY=\nQUOTED=\"\"", ...CLEAN_DIST },
    env: { ...ENV_FILE, VITE_A: "anything" },
    code: 0,
    out: ["check-public-env: ok (2 secrets, 1 public variables, 2 build files)"],
    err: [],
  },
  {
    name: "vault-shape lists allowed paths only",
    files: { "vault.json": VAULT, ...CLEAN_DIST },
    env: VAULT_ENV,
    argv: [],
    code: 0,
    out: ["check-public-env: ok (1 secrets, 0 public variables, 2 build files)"],
    err: [],
    compositionOnly: true,
  },
  {
    name: "vault-shape allow-list with spaces and blanks",
    files: { "vault.json": VAULT, ...CLEAN_DIST },
    env: { ...VAULT_ENV, SECRETS_ALLOWED_PATHS: "app/api , ops/admin ,," },
    argv: ["secret", "ops/admin#ROOT"],
    code: 0,
    out: ["ops/admin#ROOT=exam****"],
    err: [],
    compositionOnly: true,
  },
  {
    name: "vault-shape without an allow-list exposes no names, not even the empty path",
    files: { "vault.json": JSON.stringify({ "": { data: { data: { K: "v" } } }, ...JSON.parse(VAULT) }), ...CLEAN_DIST },
    env: { SECRETS_BACKEND: "vault-shape", SECRETS_FILE: "vault.json" },
    argv: [],
    code: 0,
    out: ["check-public-env: ok (0 secrets, 0 public variables, 2 build files)"],
    err: [],
    compositionOnly: true,
  },
  {
    name: "vault-shape one-character path",
    files: { "vault.json": JSON.stringify({ a: { data: { data: { K: "example-a-not-real" } } } }) },
    env: { ...VAULT_ENV, SECRETS_ALLOWED_PATHS: "a" },
    argv: ["secret", "a#K"],
    code: 0,
    out: ["a#K=exam****"],
    err: [],
  },
  {
    name: "vault-shape allowed secret is masked",
    files: { "vault.json": VAULT },
    env: VAULT_ENV,
    argv: ["secret", "app/api#TOKEN"],
    code: 0,
    out: ["app/api#TOKEN=exam****"],
    err: [],
  },
];

const leak = (name: string, extra: Partial<CliCase>, err: readonly string[]): CliCase => ({
  name,
  ...base,
  ...extra,
  code: 4,
  out: [],
  err,
});

export const NEGATIVE: readonly CliCase[] = [
  leak("secret value in a VITE_ variable", { env: { ...ENV_FILE, VITE_X: "prefix-example-token-not-real" } }, [
    "secret value of API_TOKEN exposed through VITE_X",
    "check-public-env: 1 finding(s), failing",
  ]),
  leak("secret name as a VITE_ variable", { env: { ...ENV_FILE, VITE_API_TOKEN: "other" } }, [
    "secret name API_TOKEN exposed as VITE_API_TOKEN",
    "check-public-env: 1 finding(s), failing",
  ]),
  leak("secret named with the VITE_ prefix", { files: { "secrets.env": "VITE_KEY=", ...CLEAN_DIST } }, [
    "secret VITE_KEY uses the public VITE_ prefix",
    "check-public-env: 1 finding(s), failing",
  ]),
  leak(
    "secret value and name in the build output",
    { files: { "secrets.env": SECRETS_ENV, "dist/assets/app.js": "const k='example-password-not-real';// DB_PASSWORD" } },
    [
      "secret name DB_PASSWORD found in dist/assets/app.js",
      "secret value of DB_PASSWORD found in dist/assets/app.js",
      "check-public-env: 2 finding(s), failing",
    ],
  ),
  leak(
    "findings in Spanish",
    { argv: ["--lang", "es"], env: { ...ENV_FILE, VITE_API_TOKEN: "example-token-not-real" } },
    [
      "el nombre del secreto API_TOKEN se expone como VITE_API_TOKEN",
      "el valor del secreto API_TOKEN se expone mediante VITE_API_TOKEN",
      "check-public-env: 2 hallazgo(s), fallo",
    ],
  ),
  {
    ...leak("vault key name in the build output", { files: { "vault.json": VAULT, "dist/a.js": "TOKEN" }, env: VAULT_ENV }, [
      "secret name app/api#TOKEN found in dist/a.js",
      "check-public-env: 1 finding(s), failing",
    ]),
    compositionOnly: true,
  },
  { name: "missing secrets file", ...base, files: CLEAN_DIST, code: 3, out: [], err: ["secrets file not found: secrets.env"] },
  { name: "malformed secrets line", ...base, files: { "secrets.env": "A=1\n\nnot a pair" }, code: 2, out: [], err: ["malformed line 3 in secrets file"] },
  { name: "missing secret", ...base, argv: ["secret", "NOPE"], code: 3, out: [], err: ["secret not found: NOPE"] },
  { name: "missing build output", ...base, argv: ["--dist", "nowhere"], code: 3, out: [], err: ["build output not found: nowhere"] },
  {
    name: "vault-shape denied path is audited",
    files: { "vault.json": VAULT },
    env: VAULT_ENV,
    argv: ["secret", "ops/admin#ROOT"],
    code: 4,
    out: [],
    err: ["audit event=secret-denied path=ops/admin", "secret path denied: ops/admin"],
  },
  { name: "vault-shape name without key", files: { "vault.json": VAULT }, env: VAULT_ENV, argv: ["secret", "app/api#"], code: 2, out: [], err: ["secret name must be PATH#KEY: app/api#"] },
  { name: "vault-shape name without path", files: { "vault.json": VAULT }, env: VAULT_ENV, argv: ["secret", "#TOKEN"], code: 2, out: [], err: ["secret name must be PATH#KEY: #TOKEN"] },
  { name: "vault-shape missing key", files: { "vault.json": VAULT }, env: VAULT_ENV, argv: ["secret", "app/api#NOPE"], code: 3, out: [], err: ["secret not found: app/api#NOPE"] },
  {
    name: "vault-shape missing path",
    files: { "vault.json": VAULT },
    env: { ...VAULT_ENV, SECRETS_ALLOWED_PATHS: "app/other" },
    argv: ["secret", "app/other#TOKEN"],
    code: 3,
    out: [],
    err: ["secret not found: app/other#TOKEN"],
  },
  { name: "vault-shape missing file", files: {}, env: VAULT_ENV, argv: [], code: 3, out: [], err: ["secrets file not found: vault.json"] },
  { name: "vault-shape invalid JSON", files: { "vault.json": "{" }, env: VAULT_ENV, argv: [], code: 2, out: [], err: ["secrets file is not valid JSON"] },
  // "Stryker was here!" is the literal Stryker substitutes for the empty default allow-list:
  // without SECRETS_ALLOWED_PATHS every path, including one with that name, must be denied.
  {
    name: "vault-shape without an allow-list denies every path",
    files: { "vault.json": JSON.stringify({ "Stryker was here!": { data: { data: { K: "example-k-not-real" } } } }) },
    env: { SECRETS_BACKEND: "vault-shape", SECRETS_FILE: "vault.json" },
    argv: ["secret", "Stryker was here!#K"],
    code: 4,
    out: [],
    err: ["audit event=secret-denied path=Stryker was here!", "secret path denied: Stryker was here!"],
    compositionOnly: true,
  },
  { name: "vault-shape bad backend", ...base, env: { ...ENV_FILE, SECRETS_BACKEND: "vault" }, code: 2, out: [], err: ["SECRETS_BACKEND must be envfile or vault-shape, got vault"], compositionOnly: true },
  ...[["--dist"], ["extra"], ["--lang"], ["secret"], ["secret", "A", "B"], ["--dist", "dist", "x"], ["--list", "dist"], ["show", "A"]].map(
    (argv): CliCase => ({ name: `usage error for ${argv.join(" ")}`, ...base, argv, code: 2, out: [], err: [USAGE] }),
  ),
];

export function cliScenarios(tier: string, run: CliRunner, includeComposition: boolean): void {
  const pick = (cases: readonly CliCase[]): CliCase[] =>
    cases.filter((scenario) => includeComposition || scenario.compositionOnly !== true);

  describe(`UC-VITE-SECRETS-01 ${tier} public-exposure check passes`, () => {
    it.each(pick(POSITIVE).map((scenario) => [scenario.name, scenario] as const))("UC-VITE-SECRETS-01 %s", (_name, scenario) => {
      expect(run(scenario)).toEqual({ code: scenario.code, out: scenario.out, err: scenario.err });
    });
  });

  describe(`UC-VITE-SECRETS-N1 ${tier} public-exposure check fails safely`, () => {
    it.each(pick(NEGATIVE).map((scenario) => [scenario.name, scenario] as const))("UC-VITE-SECRETS-N1 %s", (_name, scenario) => {
      const result = run(scenario);
      expect(result).toEqual({ code: scenario.code, out: scenario.out, err: scenario.err });
      for (const line of [...result.out, ...result.err]) {
        expect(line).not.toMatch(/example-[a-z-]*not-real/);
      }
    });
  });
}
