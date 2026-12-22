import { describe, expect, it } from "vitest";
import { runCli } from "@/publicEnvCli.ts";
import { fakeBuild, fakeLocale, fakeSecrets } from "@tests/component/fakes.ts";

function run(argv: readonly string[], secrets: Record<string, string>, files = [{ path: "dist/a.js", text: "ok" }], variables = [{ name: "VITE_URL", value: "https://example.invalid" }]) {
  const out: string[] = [];
  const err: string[] = [];
  const code = runCli(argv, {
    locale: fakeLocale(),
    io: { out: (line) => out.push(line), err: (line) => err.push(line) },
    secrets: () => fakeSecrets(secrets),
    buildOutput: () => fakeBuild(files),
    publicVariables: variables,
  });
  return { code, out, err };
}

describe("UC-VITE-SECRETS-01 component: public-exposure check over fake ports", () => {
  it("UC-VITE-SECRETS-01 clean build passes and counts inputs", () => {
    expect(run([], { TOKEN: "example-token-not-real" })).toEqual({
      code: 0,
      out: ['en:cli.ok{"secrets":"1","variables":"1","files":"1"}'],
      err: [],
    });
  });

  it("UC-VITE-SECRETS-01 secret command prints the masked value", () => {
    expect(run(["secret", "TOKEN"], { TOKEN: "example-token-not-real" }).out).toEqual(['en:cli.secret{"name":"TOKEN","value":"exam****"}']);
  });
});

describe("UC-VITE-SECRETS-N1 component: leaks and errors", () => {
  it("UC-VITE-SECRETS-N1 a value in the build output fails with exit 4 and no value in output", () => {
    const result = run([], { TOKEN: "example-token-not-real" }, [{ path: "dist/a.js", text: "x example-token-not-real" }]);
    expect(result.code).toBe(4);
    expect(result.err).toEqual([
      'en:cli.leak.value-file{"name":"TOKEN","path":"dist/a.js"}',
      'en:cli.leaks{"count":"1"}',
    ]);
    expect(result.err.join("\n")).not.toContain("example-token-not-real");
  });

  it("UC-VITE-SECRETS-N1 a missing secret is exit 3", () => {
    expect(run(["secret", "NOPE"], {})).toEqual({ code: 3, out: [], err: ['en:error.secret-missing{"name":"NOPE"}'] });
  });
});
