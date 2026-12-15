import { afterEach, describe, expect, it, vi } from "vitest";
import { composeApp, start } from "../../src/composition.ts";
import { AppError } from "../../src/core/errors.ts";
import { installCommand } from "../../src/core/faq.ts";
import type { LocalePort } from "../../src/ports/localePort.ts";
import { NEGOTIATION_CASES, TAGS } from "../support/parsers.ts";
import { CONTENT_URL, EN_FAQ, uiScenarios } from "../support/ui.ts";

function setLanguages(languages: readonly string[]): void {
  Object.defineProperty(navigator, "languages", { value: languages, configurable: true });
}

afterEach(() => {
  vi.unstubAllEnvs();
  vi.unstubAllGlobals();
  setLanguages(["en-US", "en"]);
});

uiScenarios("e2e", (setup, fetchSpy) => {
  setLanguages(setup.languages ?? ["en-US", "en"]);
  vi.stubEnv("VITE_CONTENT_URL", setup.remote === undefined ? "" : CONTENT_URL);
  vi.stubGlobal("fetch", fetchSpy);
  return start(document);
});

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

function composed(bundles: Record<string, unknown>, languages: readonly string[] = []): LocalePort {
  const fetch = vi.fn();
  const ports = composeApp({ bundles, contentUrl: undefined, languages, fetch });
  expect(fetch).not.toHaveBeenCalled();
  return ports.locale;
}

describe("UC-VITE-N1 e2e gen-1 core contract", () => {
  // The page always renders the command for "my-app"; the blank-prefix guard is the gen-1 contract kept for reuse.
  it("UC-VITE-N1 installCommand rejects a blank prefix and trims a valid one", () => {
    expect(() => installCommand("  ")).toThrow(new RangeError("prefix must not be empty or blank"));
    expect(installCommand(" x ")).toBe("npm create vite@latest x -- --template vanilla-ts");
  });
});

describe("UC-VITE-N1 e2e entry guards", () => {
  it("UC-VITE-N1 start rejects when the mount point is missing", async () => {
    document.body.innerHTML = "";
    await expect(start(document)).rejects.toThrow("missing #app mount point");
  });

  it("UC-VITE-01 the browser entry mounts the built-in FAQ", async () => {
    vi.resetModules();
    vi.stubEnv("VITE_CONTENT_URL", "");
    document.body.innerHTML = '<div id="app"></div>';
    await import("../../src/index.ts");
    expect(document.querySelectorAll("li")).toHaveLength(EN_FAQ.length);
  });

  it("UC-VITE-N1 the browser entry rejects without a mount point", async () => {
    vi.resetModules();
    document.body.innerHTML = "";
    await expect(import("../../src/index.ts")).rejects.toThrow("missing #app mount point");
  });
});

describe("UC-VITE-I18N-01 e2e composition: negotiation and lookup chain", () => {
  const bundles = Object.fromEntries(TAGS.map((tag) => [`/any/dir/locales/${tag}.json`, { who: tag }]));

  it.each(NEGOTIATION_CASES)("UC-VITE-I18N-01 languages %j select %j", (languages, tag) => {
    const locale = composed(bundles, languages);
    expect(locale.current()).toBe(tag);
    expect(locale.translate("who")).toBe(tag);
  });

  it("UC-VITE-I18N-01 exact, then base, then en; every placeholder replaced", () => {
    const locale = composed(
      {
        "/l/en.json": { a: "A-en", b: "B-en", c: "C-en {x} {long_name} {x}", d: "{} stays" },
        "/l/es.json": { a: "A-es", b: "B-es" },
        "/l/es-MX.json": { a: "A-mx" },
      },
      ["es-MX"],
    );
    expect([locale.translate("a"), locale.translate("b"), locale.translate("d")]).toEqual(["A-mx", "B-es", "{} stays"]);
    expect(locale.translate("c", { x: 1, long_name: "y" })).toBe("C-en 1 y 1");
  });

  it("UC-VITE-I18N-01 a region bundle without its base language falls back to en", () => {
    const locale = composed({ "/l/en.json": { a: "A-en", b: "B-en" }, "/l/pt-BR.json": { a: "A-br" } }, ["pt-BR"]);
    expect([locale.current(), locale.translate("a"), locale.translate("b")]).toEqual(["pt-BR", "A-br", "B-en"]);
  });
});

describe("UC-VITE-I18N-N1 e2e composition: locale failures", () => {
  it("UC-VITE-I18N-N1 missing key, missing variable, unsupported language", () => {
    const locale = composed({ "/l/en.json": { hi: "Hi {who}" } });
    expect([caught(() => locale.translate("nope")).exitCode, caught(() => locale.translate("nope")).vars]).toEqual([3, { key: "nope" }]);
    expect(caught(() => locale.translate("toString")).key).toBe("error.translation-missing");
    const placeholder = caught(() => locale.translate("hi"));
    expect([placeholder.exitCode, placeholder.vars]).toEqual([2, { name: "who" }]);
    expect(caught(() => locale.translate("hi", {})).key).toBe("error.placeholder");
    expect(caught(() => composed({ "/l/en.json": { c: "{constructor}" } }).translate("c")).vars).toEqual({ name: "constructor" });
    const unsupported = caught(() => locale.select("fr"));
    expect([unsupported.exitCode, unsupported.key, unsupported.vars]).toEqual([2, "error.language", { tag: "fr" }]);
    expect(caught(() => locale.select("constructor")).key).toBe("error.language");
  });

  it.each([null, [], "x", 3])("UC-VITE-I18N-N1 bundle %j is bad input", (data) => {
    const error = caught(() => composed({ "/l/en.json": data }));
    expect([error.exitCode, error.key, error.vars]).toEqual([2, "error.locale-bundle", { tag: "en" }]);
  });

  it("UC-VITE-I18N-N1 non-string value is bad input", () => {
    const error = caught(() => composed({ "/l/es.json": { ok: "1", bad: 2 } }));
    expect([error.exitCode, error.key, error.vars]).toEqual([2, "error.locale-value", { tag: "es", key: "bad" }]);
  });
});
