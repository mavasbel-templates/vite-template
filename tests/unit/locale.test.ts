import { describe, expect, it } from "vitest";
import en from "../../locales/en.json" with { type: "json" };
import es from "../../locales/es.json" with { type: "json" };
import { ImportedBundleLocale } from "../../src/adapters/importedBundleLocale.ts";
import { MemoryLocale } from "../../src/adapters/memoryLocale.ts";
import { AppError } from "../../src/core/errors.ts";
import { interpolate, lookup, negotiate, normaliseTag, parseBundle } from "../../src/core/locale.ts";
import type { LocalePort } from "../../src/ports/localePort.ts";
import { NEGOTIATION_CASES, NORMALISATION_CASES, TAGS } from "../support/parsers.ts";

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

const factories: readonly (readonly [string, (bundles: Record<string, unknown>) => LocalePort])[] = [
  ["MemoryLocale", (bundles) => new MemoryLocale(bundles)],
  [
    "ImportedBundleLocale",
    (bundles) =>
      new ImportedBundleLocale(
        Object.fromEntries(Object.entries(bundles).map(([tag, data]) => [`/app/locales/${tag}.json`, data])),
      ),
  ],
];

describe("UC-VITE-I18N-01 core locale", () => {
  it.each(NORMALISATION_CASES)("UC-VITE-I18N-01 normalises %j to %j", (raw, tag) => {
    expect(normaliseTag(raw)).toBe(tag);
  });

  it.each(NEGOTIATION_CASES)("UC-VITE-I18N-01 negotiates %j to %j", (accepted, tag) => {
    expect(negotiate(accepted, TAGS)).toBe(tag);
  });

  it("UC-VITE-I18N-01 looks up exact, then base, then en", () => {
    const catalog = { en: { a: "A-en", b: "B-en", c: "C-en" }, es: { a: "A-es", b: "B-es" }, "es-MX": { a: "A-mx" } };
    expect(lookup(catalog, "es-MX", "a")).toBe("A-mx");
    expect(lookup(catalog, "es-MX", "b")).toBe("B-es");
    expect(lookup(catalog, "es-MX", "c")).toBe("C-en");
    expect(lookup(catalog, "fr", "c")).toBe("C-en");
  });

  it("UC-VITE-I18N-01 interpolates every placeholder", () => {
    expect(interpolate("{a} and {long_name} and {a}", { a: 1, long_name: "x" })).toBe("1 and x and 1");
    expect(interpolate("{} stays", {})).toBe("{} stays");
    expect(interpolate("no vars", {})).toBe("no vars");
  });

  it("UC-VITE-I18N-01 accepts a flat bundle of strings", () => {
    const bundle = { a: "1" };
    expect(parseBundle(bundle, "en")).toBe(bundle);
  });

  it("UC-VITE-I18N-01 shipped bundles have the same keys", () => {
    expect(Object.keys(es).sort()).toEqual(Object.keys(en).sort());
  });
});

describe("UC-VITE-I18N-N1 core locale negatives", () => {
  it("UC-VITE-I18N-N1 missing key in the whole chain is missing (3)", () => {
    const error = caught(() => lookup({ en: {} }, "es", "nope"));
    expect([error.kind, error.exitCode, error.key, error.vars]).toEqual(["missing", 3, "error.translation-missing", { key: "nope" }]);
    expect(error.message).toBe("error.translation-missing");
  });

  it("UC-VITE-I18N-N1 inherited object keys are not translations", () => {
    expect(caught(() => lookup({ en: {} }, "en", "toString")).key).toBe("error.translation-missing");
  });

  it("UC-VITE-I18N-N1 missing placeholder variable is bad input (2)", () => {
    const error = caught(() => interpolate("{a} {b}", { a: 1 }));
    expect([error.kind, error.exitCode, error.key, error.vars]).toEqual(["bad-input", 2, "error.placeholder", { name: "b" }]);
    expect(caught(() => interpolate("{constructor}", {})).vars).toEqual({ name: "constructor" });
  });

  it.each([null, [], "x", 3])("UC-VITE-I18N-N1 bundle %j that is not an object is bad input", (data) => {
    const error = caught(() => parseBundle(data, "xx"));
    expect([error.exitCode, error.key, error.vars]).toEqual([2, "error.locale-bundle", { tag: "xx" }]);
  });

  it("UC-VITE-I18N-N1 non-string value is bad input", () => {
    const error = caught(() => parseBundle({ ok: "1", bad: 2 }, "xx"));
    expect([error.exitCode, error.key, error.vars]).toEqual([2, "error.locale-value", { tag: "xx", key: "bad" }]);
  });
});

describe.each(factories)("UC-VITE-I18N-01 %s adapter", (_name, create) => {
  const locale = (): LocalePort => create({ en: { hi: "Hi {who}", only: "en only" }, es: { hi: "Hola {who}" } });

  it("UC-VITE-I18N-01 lists tags, negotiates and starts in en", () => {
    const port = locale();
    expect(port.tags()).toEqual(["en", "es"]);
    expect(port.negotiate(["es-MX"])).toBe("es");
    expect(port.negotiate(["fr"])).toBe("en");
    expect(port.current()).toBe("en");
    expect(port.translate("hi", { who: "Ana" })).toBe("Hi Ana");
    expect(port.translate("only")).toBe("en only");
  });

  it("UC-VITE-I18N-01 select switches the language and falls back to en per key", () => {
    const port = locale();
    port.select("es");
    expect(port.current()).toBe("es");
    expect(port.translate("hi", { who: "Ana" })).toBe("Hola Ana");
    expect(port.translate("only")).toBe("en only");
  });

  it("UC-VITE-I18N-N1 rejects an unsupported language, a missing key and a malformed bundle", () => {
    const port = locale();
    const unsupported = caught(() => port.select("fr"));
    expect([unsupported.exitCode, unsupported.key, unsupported.vars]).toEqual([2, "error.language", { tag: "fr" }]);
    expect(caught(() => port.select("constructor")).key).toBe("error.language");
    expect(port.current()).toBe("en");
    expect(caught(() => port.translate("nope")).exitCode).toBe(3);
    expect(caught(() => port.translate("hi")).exitCode).toBe(2);
    expect(caught(() => create({ en: { a: 1 } })).vars).toEqual({ tag: "en", key: "a" });
  });
});
