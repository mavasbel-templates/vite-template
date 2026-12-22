import { beforeEach, describe, expect, it, vi } from "vitest";
import { mount } from "@/mount.ts";
import { fakeContent, fakeLocale } from "@tests/component/fakes.ts";

const ITEMS = [
  { question: "Alpha?", answer: "One." },
  { question: "Beta?", answer: "Two." },
];

function root(): HTMLElement {
  return document.querySelector<HTMLElement>("#app") as HTMLElement;
}

describe("UC-VITE-01 component: FAQ page over fake ports", () => {
  beforeEach(() => {
    document.body.innerHTML = '<div id="app"></div>';
  });

  it("UC-VITE-01 renders every string through LocalePort and filters items", async () => {
    await mount(root(), { locale: fakeLocale(), content: fakeContent({ ok: true, items: ITEMS }) });
    expect(document.querySelector("h1")?.textContent).toBe("en:app.title");
    expect(document.querySelector('[role="status"]')?.textContent).toBe('en:status.count{"count":"2"}');
    const search = document.querySelector<HTMLInputElement>("#faq-search") as HTMLInputElement;
    search.value = "beta";
    search.dispatchEvent(new Event("input"));
    expect([...document.querySelectorAll("li h2 button")].map((b) => b.textContent)).toEqual(["Beta?"]);
  });

  it("UC-VITE-N1 shows the empty status when nothing matches", async () => {
    await mount(root(), { locale: fakeLocale(), content: fakeContent({ ok: true, items: [] }) });
    expect(document.querySelector('[role="status"]')?.textContent).toBe("en:status.empty");
  });
});

describe("UC-VITE-I18N-01 component: language switch", () => {
  beforeEach(() => {
    document.body.innerHTML = '<div id="app"></div>';
  });

  it("UC-VITE-I18N-01 switch selects the tag, updates <html lang> and reloads content", async () => {
    const locale = fakeLocale();
    const content = fakeContent({ ok: true, items: ITEMS });
    const load = vi.spyOn(content, "load");
    await mount(root(), { locale, content });
    const select = document.querySelector<HTMLSelectElement>("#lang-select") as HTMLSelectElement;
    expect([...select.options].map((o) => o.textContent)).toEqual(["en:lang.en", "en:lang.es"]);
    select.value = "es";
    select.dispatchEvent(new Event("change"));
    expect(document.documentElement.lang).toBe("es");
    expect(document.querySelector("h1")?.textContent).toBe("es:app.title");
    await vi.waitFor(() => expect(load).toHaveBeenCalledTimes(2));
  });

  it("UC-VITE-I18N-N1 a LocalePort failure surfaces instead of rendering a raw key", async () => {
    const locale = fakeLocale();
    locale.translate = () => {
      throw new Error("missing translation");
    };
    await expect(mount(root(), { locale, content: fakeContent({ ok: true, items: [] }) })).rejects.toThrow("missing translation");
  });
});

describe("UC-VITE-CONTENT-01 component: content source", () => {
  beforeEach(() => {
    document.body.innerHTML = '<div id="app"></div>';
  });

  it("UC-VITE-CONTENT-01 renders the items the port returns", async () => {
    await mount(root(), { locale: fakeLocale(), content: fakeContent({ ok: true, items: ITEMS }) });
    expect(document.querySelectorAll("li")).toHaveLength(2);
  });

  it.each(["missing", "bad-input"] as const)("UC-VITE-CONTENT-N1 %s result shows the localised error key", async (kind) => {
    await mount(root(), { locale: fakeLocale(), content: fakeContent({ ok: false, kind }) });
    expect(document.querySelector('[role="status"]')?.textContent).toBe(`en:content.error.${kind}`);
    expect(document.querySelector<HTMLInputElement>("#faq-search")?.disabled).toBe(true);
  });
});
