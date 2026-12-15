// @vitest-environment node
import { createServer } from "node:http";
import type { Server } from "node:http";
import type { AddressInfo } from "node:net";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { FetchContentSource } from "../../src/adapters/fetchContentSource.ts";

let server: Server;
let base = "";

beforeAll(async () => {
  server = createServer((request, response) => {
    if (request.url === "/faq.json") {
      response.writeHead(200, { "content-type": "application/json" });
      response.end(JSON.stringify([{ question: "Live?", answer: "Yes." }]));
    } else if (request.url === "/broken.json") {
      response.writeHead(200, { "content-type": "application/json" });
      response.end("{not json");
    } else {
      response.writeHead(404);
      response.end();
    }
  });
  await new Promise<void>((resolve) => server.listen(0, resolve));
  base = `http://localhost:${(server.address() as AddressInfo).port}`;
});

afterAll(async () => {
  await new Promise((resolve) => server.close(resolve));
});

const load = (path: string) => new FetchContentSource(`${base}${path}`, (url) => fetch(url)).load();

describe("UC-VITE-CONTENT-01 live: FetchContentSource against a local HTTP server", () => {
  it("UC-VITE-CONTENT-01 loads the FAQ list", async () => {
    expect(await load("/faq.json")).toEqual({ ok: true, items: [{ question: "Live?", answer: "Yes." }] });
  });
});

describe("UC-VITE-CONTENT-N1 live: HTTP failures", () => {
  it("UC-VITE-CONTENT-N1 404 is missing", async () => {
    expect(await load("/nope.json")).toEqual({ ok: false, kind: "missing" });
  });

  it("UC-VITE-CONTENT-N1 malformed body is bad input", async () => {
    expect(await load("/broken.json")).toEqual({ ok: false, kind: "bad-input" });
  });

  it("UC-VITE-CONTENT-N1 unreachable server is missing", async () => {
    const closed = createServer();
    await new Promise<void>((resolve) => closed.listen(0, resolve));
    const port = (closed.address() as AddressInfo).port;
    await new Promise((resolve) => closed.close(resolve));
    expect(await new FetchContentSource(`http://localhost:${port}/faq.json`, (url) => fetch(url)).load()).toEqual({ ok: false, kind: "missing" });
  });
});
