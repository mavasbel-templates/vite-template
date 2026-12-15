import { describe, expect, it } from "vitest";
import en from "../../locales/en.json" with { type: "json" };
import es from "../../locales/es.json" with { type: "json" };
import { ImportedBundleLocale } from "../../src/adapters/importedBundleLocale.ts";
import { MemoryLocale } from "../../src/adapters/memoryLocale.ts";

const modules = import.meta.glob("../../locales/*.json", { eager: true, import: "default" });

describe("UC-VITE-I18N-01 live: shipped bundles through both adapters", () => {
  it("UC-VITE-I18N-01 ImportedBundleLocale derives tags from locales/<tag>.json", () => {
    const locale = new ImportedBundleLocale(modules);
    expect([...locale.tags()].sort()).toEqual(["en", "es"]);
    locale.select(locale.negotiate(["es_ES.UTF-8"]));
    expect(locale.translate("app.title")).toBe("Plantilla Vite");
  });

  it("UC-VITE-I18N-01 every key translates in every language with sample variables", () => {
    for (const locale of [new ImportedBundleLocale(modules), new MemoryLocale({ en, es })]) {
      for (const tag of locale.tags()) {
        locale.select(tag);
        for (const key of Object.keys(en)) {
          const vars = Object.fromEntries([...en[key as keyof typeof en].matchAll(/\{(\w+)\}/g)].map((m) => [m[1], "v"]));
          expect(locale.translate(key, vars)).not.toMatch(/\{\w+\}/);
        }
      }
    }
  });
});

describe("UC-VITE-I18N-N1 live: real bundles reject bad use", () => {
  it("UC-VITE-I18N-N1 unknown key and missing variable", () => {
    const locale = new MemoryLocale({ en, es });
    expect(() => locale.translate("no.such.key")).toThrow("error.translation-missing");
    expect(() => locale.translate("status.count")).toThrow("error.placeholder");
  });
});
