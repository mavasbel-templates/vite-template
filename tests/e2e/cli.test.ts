import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { dirname, join } from "node:path";
import { inspect } from "node:util";
import { afterEach, describe, expect, it, vi } from "vitest";
import { AppError } from "../../src/core/errors.ts";
import { composeSecrets, main, processIo } from "../../src/publicEnvComposition.ts";
import type { Io } from "../../src/publicEnvCli.ts";
import type { CliCase, CliResult } from "../support/cli.ts";
import { cliScenarios } from "../support/cli.ts";
import { ENV_FILE_CASES, VAULT_CASES } from "../support/parsers.ts";

const CONTROLLED = ["SECRETS_BACKEND", "SECRETS_FILE", "SECRETS_ALLOWED_PATHS", "APP_LOCALE", "LC_ALL", "LANG"];

afterEach(() => {
  vi.unstubAllEnvs();
  vi.restoreAllMocks();
});

/** Writes the files into a fresh temp dir, sets exactly `env` and passes the dir as root. */
function inTempDir<T>(files: Readonly<Record<string, string>>, env: Readonly<Record<string, string>>, action: (root: string) => T): T {
  const dir = mkdtempSync(join(tmpdir(), "vite-e2e-"));
  for (const [path, text] of Object.entries(files)) {
    mkdirSync(dirname(join(dir, path)), { recursive: true });
    writeFileSync(join(dir, path), text);
  }
  for (const name of [...CONTROLLED, ...Object.keys(process.env).filter((key) => key.startsWith("VITE_"))]) {
    vi.stubEnv(name, undefined);
  }
  for (const [name, value] of Object.entries(env)) {
    vi.stubEnv(name, value);
  }
  try {
    return action(dir);
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
}

function runMain(scenario: CliCase, io?: Io): CliResult {
  const out: string[] = [];
  const err: string[] = [];
  const sink: Io = io ?? { out: (line) => out.push(line), err: (line) => err.push(line) };
  const code = inTempDir(scenario.files, scenario.env, (root) => main(scenario.argv, sink, root));
  return { code, out, err };
}

function caught(action: () => unknown): AppError {
  try {
    action();
  } catch (error) {
    if (error instanceof AppError) {
      return error;
    }
  }
  throw new Error("expected an AppError");
}

const sink: Io = { out: () => undefined, err: () => undefined };

cliScenarios("e2e", runMain, true);

describe("UC-VITE-SECRETS-01 e2e composition: env file parsing", () => {
  it.each(ENV_FILE_CASES.map((c) => [c.name, c] as const))("UC-VITE-SECRETS-01 %s", (_name, scenario) => {
    inTempDir({ "s.env": scenario.text }, { SECRETS_FILE: "s.env" }, (root) => {
      if (typeof scenario.expected === "number") {
        expect(caught(() => composeSecrets(process.env, sink, root)).vars).toEqual({ line: scenario.expected });
        return;
      }
      const secrets = composeSecrets(process.env, sink, root);
      expect(Object.fromEntries(secrets.names().map((name) => [name, secrets.get(name).reveal()]))).toEqual(scenario.expected);
    });
  });
});

describe("UC-VITE-SECRETS-01 e2e composition: vault-shape parsing", () => {
  it.each(VAULT_CASES.map((c) => [c.name, c] as const))("UC-VITE-SECRETS-01 %s", (_name, scenario) => {
    const env = { SECRETS_BACKEND: "vault-shape", SECRETS_FILE: "v.json", SECRETS_ALLOWED_PATHS: "app/api,app/web" };
    inTempDir({ "v.json": scenario.text }, env, (root) => {
      const lines: string[] = [];
      const io: Io = { out: () => undefined, err: (line) => lines.push(line) };
      if (typeof scenario.expected === "string") {
        const error = caught(() => composeSecrets(process.env, io, root));
        expect(error.exitCode).toBe(2);
        expect(main([], io, root)).toBe(2);
        expect(lines).toEqual([scenario.expected]);
        return;
      }
      expect(composeSecrets(process.env, io, root).names()).toEqual(scenario.expected);
    });
  });
});

describe("UC-VITE-SECRETS-01 e2e composition: secrets mask themselves", () => {
  it("UC-VITE-SECRETS-01 String, JSON and inspect are masked; reveal is not", () => {
    inTempDir({ "s.env": "A=example-token-not-real\nB=12345678" }, { SECRETS_FILE: "s.env" }, (root) => {
      const secrets = composeSecrets(process.env, sink, root);
      const secret = secrets.get("A");
      expect([String(secret), JSON.stringify({ secret }), inspect(secret)]).toEqual(["exam****", '{"secret":"exam****"}', "exam****"]);
      expect(String(secrets.get("B"))).toBe("****");
      expect(secret.reveal()).toBe("example-token-not-real");
    });
  });

  it("UC-VITE-SECRETS-01 processIo writes lines to stdout and stderr", () => {
    const stdout = vi.spyOn(process.stdout, "write").mockReturnValue(true);
    const stderr = vi.spyOn(process.stderr, "write").mockReturnValue(true);
    const code = inTempDir({ "s.env": "A=1", "dist/x": "" }, { SECRETS_FILE: "s.env" }, (root) => main(["secret", "A"], processIo, root));
    const missing = inTempDir({}, { SECRETS_FILE: "s.env" }, (root) => main(["secret", "A"], processIo, root));
    const written = [stdout.mock.calls.map((call) => call[0]), stderr.mock.calls.map((call) => call[0])];
    stdout.mockRestore();
    stderr.mockRestore();
    expect([code, missing]).toEqual([0, 3]);
    expect(written).toEqual([["A=****\n"], ["secrets file not found: s.env\n"]]);
  });
});

describe("UC-VITE-SECRETS-01 e2e composition: language", () => {
  it("UC-VITE-SECRETS-01 counts are formatted for the selected language", () => {
    const format = vi.spyOn(Intl, "NumberFormat");
    const scenario: CliCase = { name: "es", files: { "s.env": "A=1", "dist/a": "" }, env: { SECRETS_FILE: "s.env", LANG: "es_ES.UTF-8" }, argv: [], code: 0, out: [], err: [] };
    expect(runMain(scenario).code).toBe(0);
    expect(format.mock.calls.map((call) => call[0])).toEqual(["es", "es", "es"]);
  });
});

describe("UC-VITE-SECRETS-N1 e2e composition: failures", () => {
  it("UC-VITE-SECRETS-N1 a failing output stream is not swallowed", () => {
    const broken: Io = {
      out: () => {
        throw new TypeError("EPIPE");
      },
      err: () => undefined,
    };
    const scenario: CliCase = { name: "broken", files: { "s.env": "A=1", "dist/a": "" }, env: { SECRETS_FILE: "s.env" }, argv: [], code: 0, out: [], err: [] };
    expect(() => runMain(scenario, broken)).toThrow("EPIPE");
  });

  it("UC-VITE-SECRETS-N1 a file given as build output is missing (3)", () => {
    expect(runMain({ name: "file", files: { "s.env": "A=1", f: "" }, env: { SECRETS_FILE: "s.env" }, argv: ["--dist", "f"], code: 3, out: [], err: [] })).toEqual({
      code: 3,
      out: [],
      err: ["build output not found: f"],
    });
  });
});
