// @vitest-environment node
// Built-artifact smokes: `vite build` into a fresh temp directory, `vite preview`
// of it on an OS-assigned free port, and the public-exposure check as a
// subprocess on that build. Each run is isolated, so concurrent Stryker workers
// never share an output directory or a port (4318 is the manual/CI port).
import { spawn, spawnSync } from "node:child_process";
import type { ChildProcess } from "node:child_process";
import { mkdtempSync, rmSync } from "node:fs";
import { createServer } from "node:net";
import type { AddressInfo } from "node:net";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { afterAll, beforeAll, describe, expect, it } from "vitest";

const ROOT = join(import.meta.dirname, "../..");
const VITE = join(ROOT, "node_modules/vite/bin/vite.js");
const OUT = mkdtempSync(join(tmpdir(), "vite-dist-"));
let preview: ChildProcess | undefined;

beforeAll(() => {
  const build = spawnSync(process.execPath, [VITE, "build", "--outDir", OUT, "--emptyOutDir"], { cwd: ROOT, encoding: "utf8" });
  expect(build.status).toBe(0);
}, 60000);

async function freePort(): Promise<number> {
  const server = createServer();
  await new Promise<void>((resolve) => server.listen(0, resolve));
  const port = (server.address() as AddressInfo).port;
  await new Promise((resolve) => server.close(resolve));
  return port;
}

afterAll(async () => {
  if (preview !== undefined && preview.exitCode === null) {
    const exited = new Promise((resolve) => preview?.once("exit", resolve));
    preview.kill("SIGTERM");
    await exited;
  }
  rmSync(OUT, { recursive: true, force: true });
});

async function waitForHtml(url: string): Promise<string> {
  for (let attempt = 0; attempt < 100; attempt += 1) {
    try {
      const response = await fetch(url);
      if (response.ok) {
        return await response.text();
      }
    } catch {
      // server not listening yet
    }
    await new Promise((resolve) => setTimeout(resolve, 100));
  }
  throw new Error(`preview did not answer on ${url}`);
}

function check(args: readonly string[], env: Record<string, string>) {
  const result = spawnSync(process.execPath, ["--import", join(ROOT, "scripts/alias-hooks.mjs"), join(ROOT, "scripts/check-public-env.ts"), ...args], {
    cwd: ROOT,
    env: { PATH: String(process.env.PATH), ...env },
    encoding: "utf8",
  });
  return { code: result.status, out: result.stdout, err: result.stderr };
}

describe("UC-VITE-01 e2e smoke: built preview", () => {
  it("UC-VITE-01 vite preview serves the built HTML with the mount point", async () => {
    const port = await freePort();
    preview = spawn(process.execPath, [VITE, "preview", "--outDir", OUT, "--port", String(port), "--strictPort"], { cwd: ROOT, stdio: "ignore" });
    const html = await waitForHtml(`http://localhost:${port}/`);
    expect(html).toContain('<div id="app"></div>');
    expect(html).toContain('<html lang="en">');
  }, 30000);
});

describe("UC-VITE-SECRETS-01 e2e smoke: check-public-env on the real build", () => {
  it("UC-VITE-SECRETS-01 the fixture secrets never reach dist/", () => {
    const result = check(["--dist", OUT], { SECRETS_FILE: "tests/fixtures/secrets.env" });
    expect(result.code).toBe(0);
    expect(result.out).toBe("check-public-env: ok (2 secrets, 0 public variables, 4 build files)\n");
  });

  it("UC-VITE-SECRETS-N1 a VITE_ variable holding a secret value fails with exit 4", () => {
    const result = check(["--lang", "es", "--dist", OUT], { SECRETS_FILE: "tests/fixtures/secrets.env", VITE_API_TOKEN: "example-token-not-real" });
    expect(result).toEqual({
      code: 4,
      out: "",
      err:
        "el nombre del secreto API_TOKEN se expone como VITE_API_TOKEN\n" +
        "el valor del secreto API_TOKEN se expone mediante VITE_API_TOKEN\n" +
        "check-public-env: 2 hallazgo(s), fallo\n",
    });
  });

  it("UC-VITE-SECRETS-N1 vault-shape denied path through the real entry", () => {
    const result = check(["secret", "ops/admin#ROOT"], {
      SECRETS_BACKEND: "vault-shape",
      SECRETS_FILE: "tests/fixtures/vault.json",
      SECRETS_ALLOWED_PATHS: "app/api",
    });
    expect(result).toEqual({ code: 4, out: "", err: "audit event=secret-denied path=ops/admin\nsecret path denied: ops/admin\n" });
  });
});
