import { describe, expect, it, vi } from "vitest";
import { BundledContentSource } from "../../src/adapters/bundledContentSource.ts";
import { FetchContentSource } from "../../src/adapters/fetchContentSource.ts";
import { MemoryLocale } from "../../src/adapters/memoryLocale.ts";
import { parseFaq } from "../../src/core/content.ts";

describe("UC-VITE-CONTENT-01 content", () => {
  it("UC-VITE-CONTENT-01 parses a list of question/answer items, dropping extra fields", () => {
    expect(parseFaq([{ question: "q", answer: "a", extra: 1 }])).toEqual({ ok: true, items: [{ question: "q", answer: "a" }] });
    expect(parseFaq([])).toEqual({ ok: true, items: [] });
  });

  it("UC-VITE-CONTENT-01 FetchContentSource fetches the configured URL", async () => {
    const fetchSpy = vi.fn(async () => Response.json([{ question: "q", answer: "a" }]));
    const result = await new FetchContentSource("https://content.example.invalid/x.json", fetchSpy).load();
    expect(fetchSpy).toHaveBeenCalledWith("https://content.example.invalid/x.json");
    expect(result).toEqual({ ok: true, items: [{ question: "q", answer: "a" }] });
  });

  it("UC-VITE-CONTENT-01 BundledContentSource translates the built-in FAQ", async () => {
    const locale = new MemoryLocale({
      en: {
        "faq.dev.question": "dq", "faq.dev.answer": "da",
        "faq.gates.question": "gq", "faq.gates.answer": "ga",
        "faq.build.question": "bq", "faq.build.answer": "ba",
      },
    });
    expect(await new BundledContentSource(locale).load()).toEqual({
      ok: true,
      items: [
        { question: "dq", answer: "da" },
        { question: "gq", answer: "ga" },
        { question: "bq", answer: "ba" },
      ],
    });
  });
});

describe("UC-VITE-CONTENT-N1 content errors", () => {
  it.each([{}, "x", null, [null], [undefined], ["x"], [{ question: "q" }], [{ answer: "a" }], [{ question: 1, answer: "a" }], [{ question: "q", answer: 1 }]])(
    "UC-VITE-CONTENT-N1 %j is malformed",
    (data) => {
      expect(parseFaq(data)).toEqual({ ok: false, kind: "bad-input" });
    },
  );

  it.each([
    ["non-2xx", async () => new Response("[]", { status: 500 }), "missing"],
    ["unreachable", async () => Promise.reject(new TypeError("fetch failed")), "missing"],
    ["invalid JSON", async () => new Response("{", { status: 200 }), "bad-input"],
    ["wrong shape", async () => Response.json({ items: [] }), "bad-input"],
  ] as const)("UC-VITE-CONTENT-N1 FetchContentSource %s", async (_name, fetchFunction, kind) => {
    expect(await new FetchContentSource("https://content.example.invalid/x.json", fetchFunction).load()).toEqual({ ok: false, kind });
  });
});
