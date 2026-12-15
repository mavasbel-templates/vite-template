import { inspect } from "node:util";
import { describe, expect, it, vi } from "vitest";
import { DistDirectory } from "../../src/adapters/distDirectory.ts";
import { EnvFileSecrets } from "../../src/adapters/envFileSecrets.ts";
import { VaultShapeSecrets } from "../../src/adapters/vaultShapeSecrets.ts";
import { AppError, isRecord } from "../../src/core/errors.ts";
import { parseEnvFile } from "../../src/core/envFile.ts";
import { findLeaks, publicVariables } from "../../src/core/leaks.ts";
import { Secret, mask } from "../../src/core/secret.ts";
import { parseVaultShape, splitVaultName } from "../../src/core/vaultShape.ts";
import { ENV_FILE_CASES, VAULT_CASES } from "../support/parsers.ts";

const VALUE = "example-token-not-real";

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

const missingFile = (): string => {
  throw new Error("ENOENT");
};

describe("UC-VITE-SECRETS-01 secret values mask themselves", () => {
  it("UC-VITE-SECRETS-01 masks by length", () => {
    expect(mask("123456789")).toBe("1234****");
    expect(mask("12345678")).toBe("****");
    expect(mask("")).toBe("****");
  });

  it("UC-VITE-SECRETS-01 masks in String, template, JSON and inspect; reveal returns the value", () => {
    const secret = new Secret(VALUE);
    expect(String(secret)).toBe("exam****");
    expect(`${secret}`).toBe("exam****");
    expect(JSON.stringify({ secret })).toBe('{"secret":"exam****"}');
    expect(inspect(secret)).toBe("exam****");
    expect(inspect({ secret })).not.toContain(VALUE);
    expect(secret.reveal()).toBe(VALUE);
  });

  it("UC-VITE-SECRETS-01 maps error kinds to exit codes", () => {
    expect(new AppError("bad-input", "k", {}).exitCode).toBe(2);
    expect(new AppError("missing", "k", {}).exitCode).toBe(3);
    expect(new AppError("compliance", "k", { a: 1 }).exitCode).toBe(4);
    expect(new AppError("missing", "k", {})).toBeInstanceOf(Error);
    expect([isRecord({}), isRecord([]), isRecord(null), isRecord("x")]).toEqual([true, false, false, false]);
  });
});

describe("UC-VITE-SECRETS-01 env file parser", () => {
  it.each(ENV_FILE_CASES.map((c) => [c.name, c] as const))("UC-VITE-SECRETS-01 %s", (_name, scenario) => {
    if (typeof scenario.expected === "number") {
      const error = caught(() => parseEnvFile(scenario.text));
      expect([error.exitCode, error.key, error.vars]).toEqual([2, "error.secrets-line", { line: scenario.expected }]);
      return;
    }
    expect(Object.fromEntries(parseEnvFile(scenario.text))).toEqual(scenario.expected);
  });
});

describe("UC-VITE-SECRETS-01 vault-shape parser", () => {
  it.each(VAULT_CASES.map((c) => [c.name, c] as const))("UC-VITE-SECRETS-01 %s", (_name, scenario) => {
    if (typeof scenario.expected === "string") {
      expect(caught(() => new VaultShapeSecrets("v.json", ["app/api", "app/web"], () => scenario.text, vi.fn())).exitCode).toBe(2);
      expect(() => parseVaultShape(scenario.text)).toThrow(AppError);
      return;
    }
    const secrets = new VaultShapeSecrets("v.json", ["app/api", "app/web"], () => scenario.text, vi.fn());
    expect(secrets.names()).toEqual(scenario.expected);
  });

  it("UC-VITE-SECRETS-01 splits path#key at the last hash", () => {
    expect(splitVaultName("a/b#c#K")).toEqual(["a/b#c", "K"]);
    expect(splitVaultName("p#k")).toEqual(["p", "k"]);
  });

  it.each(["nohash", "#k", "p#", ""])("UC-VITE-SECRETS-N1 rejects the name %j", (name) => {
    const error = caught(() => splitVaultName(name));
    expect([error.exitCode, error.key, error.vars]).toEqual([2, "error.secret-name", { name }]);
  });
});

describe("UC-VITE-SECRETS-01 adapters", () => {
  it("UC-VITE-SECRETS-01 EnvFileSecrets reads names and values from the given path", () => {
    const read = vi.fn(() => `A=${VALUE}\nB=2`);
    const secrets = new EnvFileSecrets("s.env", read);
    expect(read).toHaveBeenCalledWith("s.env");
    expect(secrets.names()).toEqual(["A", "B"]);
    expect(secrets.get("A").reveal()).toBe(VALUE);
  });

  it("UC-VITE-SECRETS-01 VaultShapeSecrets returns an allowed secret without auditing", () => {
    const audit = vi.fn();
    const read = vi.fn(() => JSON.stringify({ "app/api": { data: { data: { K: VALUE } } } }));
    const secrets = new VaultShapeSecrets("v.json", ["app/api"], read, audit);
    expect(read).toHaveBeenCalledWith("v.json");
    expect(secrets.get("app/api#K").reveal()).toBe(VALUE);
    expect(audit).not.toHaveBeenCalled();
  });

  it("UC-VITE-SECRETS-01 DistDirectory reads every listed file", () => {
    const list = vi.fn(() => ["d/a.js", "d/b.html"]);
    const files = new DistDirectory("d", list, (path) => `text of ${path}`).files();
    expect(list).toHaveBeenCalledWith("d");
    expect(files).toEqual([
      { path: "d/a.js", text: "text of d/a.js" },
      { path: "d/b.html", text: "text of d/b.html" },
    ]);
  });

  it("UC-VITE-SECRETS-01 publicVariables keeps VITE_ variables only", () => {
    expect(publicVariables({ VITE_A: "1", A: "2", XVITE_B: "3", vite_c: "4" })).toEqual([{ name: "VITE_A", value: "1" }]);
  });

  it("UC-VITE-SECRETS-N1 findLeaks matches the key part of a vault name", () => {
    expect(findLeaks([{ name: "app/api#TOKEN", value: "" }], [{ name: "VITE_TOKEN", value: "" }], [{ path: "a.js", text: "TOKEN" }])).toEqual([
      { key: "cli.leak.name-env", vars: { name: "app/api#TOKEN", variable: "VITE_TOKEN" } },
      { key: "cli.leak.name-file", vars: { name: "app/api#TOKEN", path: "a.js" } },
    ]);
  });

  it("UC-VITE-SECRETS-01 findLeaks reports nothing for clean inputs", () => {
    expect(findLeaks([{ name: "p#K", value: VALUE }], [{ name: "VITE_P", value: "x" }], [{ path: "a", text: "k" }])).toEqual([]);
  });
});

describe("UC-VITE-SECRETS-N1 adapters fail safely", () => {
  it("UC-VITE-SECRETS-N1 EnvFileSecrets: missing file and key are missing (3)", () => {
    const file = caught(() => new EnvFileSecrets("s.env", missingFile));
    expect([file.exitCode, file.key, file.vars]).toEqual([3, "error.secrets-file-missing", { path: "s.env" }]);
    const key = caught(() => new EnvFileSecrets("s.env", () => "A=1").get("B"));
    expect([key.exitCode, key.key, key.vars]).toEqual([3, "error.secret-missing", { name: "B" }]);
  });

  it("UC-VITE-SECRETS-N1 VaultShapeSecrets: denied path audits once and is compliance (4)", () => {
    const audit = vi.fn();
    const secrets = new VaultShapeSecrets("v.json", ["app/api"], () => JSON.stringify({ "ops/x": { data: { data: { K: VALUE } } } }), audit);
    const error = caught(() => secrets.get("ops/x#K"));
    expect([error.exitCode, error.key, error.vars]).toEqual([4, "error.secret-denied", { path: "ops/x" }]);
    expect(audit).toHaveBeenCalledExactlyOnceWith("audit event=secret-denied path=ops/x");
    expect(JSON.stringify(error)).not.toContain(VALUE);
  });

  it("UC-VITE-SECRETS-N1 VaultShapeSecrets: missing file, path and key", () => {
    expect(caught(() => new VaultShapeSecrets("v.json", [], missingFile, vi.fn())).vars).toEqual({ path: "v.json" });
    const secrets = new VaultShapeSecrets("v.json", ["a", "b"], () => '{"a":{"data":{"data":{}}}}', vi.fn());
    expect(caught(() => secrets.get("a#K")).vars).toEqual({ name: "a#K" });
    expect(caught(() => secrets.get("b#K")).exitCode).toBe(3);
  });

  it("UC-VITE-SECRETS-N1 vault-shape parser error messages", () => {
    for (const scenario of VAULT_CASES) {
      if (typeof scenario.expected === "string") {
        const error = caught(() => parseVaultShape(scenario.text));
        expect(error.exitCode).toBe(2);
        expect(error.key).toMatch(/^error\.secrets-/);
      }
    }
    expect(caught(() => parseVaultShape('{"p":{"data":{"data":{"k":1}}}}')).vars).toEqual({ name: "p#k" });
    expect(caught(() => parseVaultShape('{"p":1}')).vars).toEqual({ path: "p" });
    expect(caught(() => parseVaultShape("[]")).key).toBe("error.secrets-root");
    expect(caught(() => parseVaultShape("{")).key).toBe("error.secrets-json");
  });

  it("UC-VITE-SECRETS-N1 DistDirectory: missing directory is missing (3)", () => {
    const error = caught(() =>
      new DistDirectory(
        "d",
        () => {
          throw new Error("ENOENT");
        },
        missingFile,
      ).files(),
    );
    expect([error.exitCode, error.key, error.vars]).toEqual([3, "error.dist-missing", { path: "d" }]);
  });
});
