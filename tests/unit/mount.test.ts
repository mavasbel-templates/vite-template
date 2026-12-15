import en from "../../locales/en.json" with { type: "json" };
import es from "../../locales/es.json" with { type: "json" };
import { BundledContentSource } from "../../src/adapters/bundledContentSource.ts";
import { FetchContentSource } from "../../src/adapters/fetchContentSource.ts";
import { MemoryLocale } from "../../src/adapters/memoryLocale.ts";
import { mount } from "../../src/mount.ts";
import { CONTENT_URL, uiScenarios } from "../support/ui.ts";

uiScenarios("unit", (setup, fetchSpy) => {
  const locale = new MemoryLocale({ en, es });
  locale.select(locale.negotiate(setup.languages ?? ["en"]));
  const content = setup.remote === undefined ? new BundledContentSource(locale) : new FetchContentSource(CONTENT_URL, fetchSpy);
  const root = document.querySelector<HTMLElement>("#app");
  if (root === null) {
    throw new Error("missing #app");
  }
  return mount(root, { locale, content });
});
