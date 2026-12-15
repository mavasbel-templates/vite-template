import { describe, expect, it } from "vitest";
import en from "../../locales/en.json" with { type: "json" };
import es from "../../locales/es.json" with { type: "json" };
import { DistDirectory } from "../../src/adapters/distDirectory.ts";
import { EnvFileSecrets } from "../../src/adapters/envFileSecrets.ts";
import { MemoryLocale } from "../../src/adapters/memoryLocale.ts";
import { VaultShapeSecrets } from "../../src/adapters/vaultShapeSecrets.ts";
import { publicVariables } from "../../src/core/leaks.ts";
import type { Io } from "../../src/publicEnvCli.ts";
import { runCli, splitLanguage } from "../../src/publicEnvCli.ts";
import type { CliCase, CliResult } from "../support/cli.ts";
import { cliScenarios } from "../support/cli.ts";

function runInMemory(scenario: CliCase, io?: Io): CliResult {
  const out: string[] = [];
  const err: string[] = [];
  const sink: Io = io ?? { out: (line) => out.push(line), err: (line) => err.push(line) };
  const readText = (path: string): string => {
    const text = scenario.files[path];
    if (text === undefined) {
      throw new Error("ENOENT");
    }
    return text;
  };
  const listFiles = (directory: string): string[] => {
    const paths = Object.keys(scenario.files).filter((path) => path.startsWith(`${directory}/`));
    if (paths.length === 0) {
      throw new Error("ENOENT");
    }
    return paths;
  };
  const env = scenario.env;
  const { lang, rest } = splitLanguage(scenario.argv);
  const locale = new MemoryLocale({ en, es });
  locale.select(locale.negotiate([lang, env.APP_LOCALE, env.LC_ALL, env.LANG].filter((tag) => tag !== undefined)));
  const file = String(env.SECRETS_FILE);
  const code = runCli(rest, {
    locale,
    io: sink,
    secrets: () =>
      env.SECRETS_BACKEND === "vault-shape"
        ? new VaultShapeSecrets(file, String(env.SECRETS_ALLOWED_PATHS).split(","), readText, sink.err)
        : new EnvFileSecrets(file, readText),
    buildOutput: (directory) => new DistDirectory(directory, listFiles, readText),
    publicVariables: publicVariables(env),
  });
  return { code, out, err };
}

cliScenarios("unit", runInMemory, false);

describe("UC-VITE-SECRETS-N1 unit CLI edge cases", () => {
  it("UC-VITE-SECRETS-N1 splitLanguage needs a value after --lang", () => {
    expect(splitLanguage(["--lang", "es", "x"])).toEqual({ lang: "es", rest: ["x"] });
    expect(splitLanguage(["--lang"])).toEqual({ lang: undefined, rest: ["--lang"] });
    expect(splitLanguage(["x", "--lang", "es"])).toEqual({ lang: undefined, rest: ["x", "--lang", "es"] });
  });

  it("UC-VITE-SECRETS-N1 a failing output stream is not swallowed", () => {
    const broken: Io = {
      out: () => {
        throw new TypeError("EPIPE");
      },
      err: () => undefined,
    };
    const scenario: CliCase = {
      name: "broken",
      files: { "s.env": "A=1", "dist/a": "" },
      env: { SECRETS_FILE: "s.env" },
      argv: [],
      code: 0,
      out: [],
      err: [],
    };
    expect(() => runInMemory(scenario, broken)).toThrow("EPIPE");
  });
});
