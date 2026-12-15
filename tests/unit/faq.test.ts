import { describe, expect, it } from "vitest";
import { filterFaq, installCommand, nextExpanded } from "../../src/core/faq.ts";

const items = [
  { question: "How do I start?", answer: "Run npm run dev." },
  { question: "How do I gate?", answer: "Run typescript and tests." },
] as const;

describe("UC-VITE-01 core", () => {
  it("returns every item for an empty or blank query", () => {
    expect(filterFaq(items, "")).toHaveLength(2);
    expect(filterFaq(items, "   ")).toHaveLength(2);
    expect(filterFaq(items, "")).not.toBe(items);
  });

  it("matches the question case-insensitively", () => {
    expect(filterFaq(items, "START")).toHaveLength(1);
  });

  it("matches the answer case-insensitively", () => {
    expect(filterFaq(items, "TYPESCRIPT")).toHaveLength(1);
  });

  it("returns no items when nothing matches", () => {
    expect(filterFaq(items, "zebra")).toEqual([]);
  });

  it("toggles expansion both ways", () => {
    expect(nextExpanded(false)).toBe(true);
    expect(nextExpanded(true)).toBe(false);
  });

  it("builds the install command and trims the prefix", () => {
    expect(installCommand("  my-app  ")).toBe(
      "npm create vite@latest my-app -- --template vanilla-ts",
    );
  });
});

describe("UC-VITE-N1 core negatives", () => {
  it("rejects a blank prefix", () => {
    expect(() => installCommand("   ")).toThrow(RangeError);
  });
});

describe("UC-VITE-N1 core contracts", () => {
  it("pins the blank-prefix error message", () => {
    expect(() => installCommand("  ")).toThrow("prefix must not be empty or blank");
  });
});
