// @vitest-environment node
import { spawnSync } from "node:child_process";
import { mkdirSync, mkdtempSync, readFileSync, readdirSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { DistDirectory } from "../../src/adapters/distDirectory.ts";
import { EnvFileSecrets } from "../../src/adapters/envFileSecrets.ts";
import { VaultShapeSecrets } from "../../src/adapters/vaultShapeSecrets.ts";
import { SECRETS_ENV, VAULT } from "../support/cli.ts";

const readText = (path: string): string => readFileSync(path, "utf8");
const listFiles = (directory: string): string[] =>
  readdirSync(directory, { recursive: true, withFileTypes: true })
    .filter((entry) => entry.isFile())
    .map((entry) => join(entry.parentPath, entry.name));
const ROOT = join(import.meta.dirname, "../..");
let dir = "";

beforeEach(() => {
  dir = mkdtempSync(join(tmpdir(), "vite-live-"));
  writeFileSync(join(dir, "secrets.env"), SECRETS_ENV);
  writeFileSync(join(dir, "vault.json"), VAULT);
  mkdirSync(join(dir, "dist/assets"), { recursive: true });
  writeFileSync(join(dir, "dist/index.html"), "<div id=\"app\"></div>");
  writeFileSync(join(dir, "dist/assets/app.js"), "console.log(1)");
});

afterEach(() => {
  rmSync(dir, { recursive: true, force: true });
});

function cli(args: readonly string[], env: Record<string, string>) {
  const result = spawnSync(process.execPath, ["--import", join(ROOT, "scripts/alias-hooks.mjs"), join(ROOT, "scripts/check-public-env.ts"), ...args], {
    cwd: dir,
    env: { PATH: String(process.env.PATH), ...env },
    encoding: "utf8",
  });
  return { code: result.status, out: result.stdout, err: result.stderr };
}

describe("UC-VITE-SECRETS-01 live: real files", () => {
  it("UC-VITE-SECRETS-01 adapters read a real env file, vault file and dist tree", () => {
    const env = new EnvFileSecrets(join(dir, "secrets.env"), readText);
    expect(env.names()).toEqual(["API_TOKEN", "DB_PASSWORD"]);
    const vault = new VaultShapeSecrets(join(dir, "vault.json"), ["app/api"], readText, vi.fn());
    expect(String(vault.get("app/api#TOKEN"))).toBe("exam****");
    const files = new DistDirectory(join(dir, "dist"), listFiles, readText).files();
    expect(files.map((file) => file.path.slice(dir.length + 1)).sort()).toEqual(["dist/assets/app.js", "dist/index.html"]);
  });

  it("UC-VITE-SECRETS-01 subprocess: clean build exits 0", () => {
    expect(cli([], { SECRETS_FILE: "secrets.env" })).toEqual({
      code: 0,
      out: "check-public-env: ok (2 secrets, 0 public variables, 2 build files)\n",
      err: "",
    });
  });
});

describe("UC-VITE-SECRETS-N1 live: real failures", () => {
  it("UC-VITE-SECRETS-N1 missing real file and directory are exit 3", () => {
    expect(() => new EnvFileSecrets(join(dir, "nope.env"), readText)).toThrow("error.secrets-file-missing");
    expect(() => new DistDirectory(join(dir, "nope"), listFiles, readText).files()).toThrow("error.dist-missing");
    expect(cli(["--dist", "nope"], { SECRETS_FILE: "secrets.env" }).code).toBe(3);
  });

  it("UC-VITE-SECRETS-N1 subprocess: a leaked value exits 4 with masked output", () => {
    writeFileSync(join(dir, "dist/assets/app.js"), "const t='example-token-not-real'");
    const result = cli([], { SECRETS_FILE: "secrets.env", VITE_SAFE: "x" });
    expect(result.code).toBe(4);
    expect(result.err).toBe("secret value of API_TOKEN found in dist/assets/app.js\ncheck-public-env: 1 finding(s), failing\n");
    expect(result.out + result.err).not.toContain("example-token-not-real");
  });

  it("UC-VITE-SECRETS-N1 subprocess: denied vault path exits 4 with an audit line", () => {
    const result = cli(["secret", "ops/admin#ROOT"], { SECRETS_BACKEND: "vault-shape", SECRETS_FILE: "vault.json", SECRETS_ALLOWED_PATHS: "app/api" });
    expect(result).toEqual({ code: 4, out: "", err: "audit event=secret-denied path=ops/admin\nsecret path denied: ops/admin\n" });
  });
});
