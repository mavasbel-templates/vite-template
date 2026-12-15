/**
 * UI scenarios shared by the unit tier (adapters wired by hand) and the e2e
 * tier (real composition root). A Mounter must call `mount` synchronously.
 */

import { afterEach, describe, expect, it, vi } from "vitest";

export const CONTENT_URL = "https://content.example.invalid/faq.json";

export interface UiSetup {
  readonly languages?: readonly string[];
  /** Remote content: HTTP status + body, or "unreachable". Absent: built-in FAQ. */
  readonly remote?: { readonly status: number; readonly body: string } | "unreachable";
}

export type Mounter = (setup: UiSetup, fetchSpy: (url: string) => Promise<Response>) => Promise<void>;

export const EN_FAQ = [
  ["How do I start the dev server?", "Run npm run dev and open the printed URL."],
  ["How do I run the gates?", "Run npm run typecheck, npm run lint, and npm test."],
  ["How do I build for production?", "Run npm run build, then npm run preview to serve dist/."],
];

export const ES_FAQ = [
  ["¿Cómo inicio el servidor de desarrollo?", "Ejecuta npm run dev y abre la URL que aparece."],
  ["¿Cómo ejecuto las comprobaciones?", "Ejecuta npm run typecheck, npm run lint y npm test."],
  ["¿Cómo genero la versión de producción?", "Ejecuta npm run build y luego npm run preview para servir dist/."],
];

export const INSTALL = "npm create vite@latest my-app -- --template vanilla-ts";

const q = <T extends Element>(selector: string): T => {
  const node = document.querySelector<T>(selector);
  if (node === null) {
    throw new Error(`missing ${selector}`);
  }
  return node;
};

const search = (): HTMLInputElement => q<HTMLInputElement>("#faq-search");
const select = (): HTMLSelectElement => q<HTMLSelectElement>("#lang-select");
const status = (): string | null => q('[role="status"]').textContent;
const copyButton = (): HTMLButtonElement => q<HTMLButtonElement>("pre + button");
const toggles = (): HTMLButtonElement[] => [...document.querySelectorAll<HTMLButtonElement>("li > h2 > button")];
const faqTexts = (): string[][] =>
  [...document.querySelectorAll("li")].map((row) => [
    String(row.querySelector("h2 > button")?.textContent),
    String(row.querySelector("p")?.textContent),
  ]);

function type(value: string): void {
  search().value = value;
  search().dispatchEvent(new Event("input"));
}

async function switchTo(tag: string): Promise<void> {
  select().value = tag;
  select().dispatchEvent(new Event("change"));
  await vi.waitFor(() => expect(search().disabled).toBe(false));
}

function respond(setup: UiSetup): (url: string) => Promise<Response> {
  return vi.fn(async () => {
    const remote = setup.remote;
    if (remote === "unreachable") {
      throw new TypeError("fetch failed");
    }
    return remote === undefined ? new Response() : new Response(remote.body, { status: remote.status });
  });
}

export function uiScenarios(tier: string, mountApp: Mounter): void {
  const start = async (setup: UiSetup = {}): Promise<(url: string) => Promise<Response>> => {
    document.documentElement.lang = "";
    document.title = "";
    document.body.innerHTML = '<div id="app"></div>';
    const fetchSpy = respond(setup);
    await mountApp(setup, fetchSpy);
    return fetchSpy;
  };

  afterEach(() => {
    document.body.innerHTML = "";
    Reflect.deleteProperty(navigator, "clipboard");
    vi.restoreAllMocks();
  });

  describe(`UC-VITE-01 ${tier} render and interaction`, () => {
    it("UC-VITE-01 renders the full accessible structure in English", async () => {
      await start({ languages: ["en-US"] });
      expect(document.documentElement.lang).toBe("en");
      expect(document.title).toBe("Vite Template");
      const main = q("#app > main");
      expect(main.className).toBe("page");
      expect([...main.children].map((node) => node.tagName)).toEqual([
        "H1", "LABEL", "SELECT", "LABEL", "INPUT", "UL", "P", "PRE", "BUTTON",
      ]);
      const heading = q("h1");
      expect(heading.className).toBe("");
      expect(heading.textContent).toBe("Vite Template");
      const labels = [...document.querySelectorAll("label")];
      expect(labels.map((label) => [label.htmlFor, label.textContent])).toEqual([
        ["lang-select", "Language"],
        ["faq-search", "Search the FAQ"],
      ]);
      const options = [...select().options];
      expect(options.map((option) => [option.value, option.lang, option.textContent, option.selected])).toEqual([
        ["en", "en", "English", true],
        ["es", "es", "Español", false],
      ]);
      expect(search().type).toBe("search");
      expect(search().autocomplete).toBe("off");
      expect(search().disabled).toBe(false);
      const list = q("ul");
      expect(list.className).toBe("faq");
      expect(list.id).toBe("faq-list");
      const statusNode = q("p.status");
      expect(statusNode.getAttribute("role")).toBe("status");
      expect(statusNode.textContent).toBe("3 questions");
      expect(q("pre > code").textContent).toBe(INSTALL);
      expect(copyButton().type).toBe("button");
      expect(copyButton().textContent).toBe("Copy install command");
      expect(faqTexts()).toEqual(EN_FAQ);
      for (const toggle of toggles()) {
        expect(toggle.type).toBe("button");
        expect(toggle.getAttribute("aria-expanded")).toBe("false");
      }
      for (const answer of document.querySelectorAll<HTMLElement>("li > p")) {
        expect(answer.hidden).toBe(true);
      }
    });

    it("UC-VITE-01 expands and collapses only the clicked answer", async () => {
      await start();
      const [first, second] = toggles();
      const answers = [...document.querySelectorAll<HTMLElement>("li > p")];
      first?.click();
      expect(first?.getAttribute("aria-expanded")).toBe("true");
      expect(answers[0]?.hidden).toBe(false);
      expect(second?.getAttribute("aria-expanded")).toBe("false");
      expect(answers[1]?.hidden).toBe(true);
      first?.click();
      expect(first?.getAttribute("aria-expanded")).toBe("false");
      expect(answers[0]?.hidden).toBe(true);
    });

    it("UC-VITE-01 filters as the user types and reports counts", async () => {
      await start();
      type("  START  ");
      expect(faqTexts()).toEqual([EN_FAQ[0]]);
      expect(status()).toBe("1 questions");
      type("PRINTED url");
      expect(faqTexts()).toEqual([EN_FAQ[0]]);
      type("zebra");
      expect(toggles()).toHaveLength(0);
      expect(status()).toBe("No matching questions.");
      type("");
      expect(toggles()).toHaveLength(3);
      expect(status()).toBe("3 questions");
    });

    it("UC-VITE-01 copies the install command when the clipboard exists", async () => {
      const writeText = vi.fn().mockResolvedValue(undefined);
      Object.defineProperty(navigator, "clipboard", { value: { writeText }, configurable: true });
      await start();
      copyButton().click();
      expect(writeText).toHaveBeenCalledWith(INSTALL);
      expect(copyButton().textContent).toBe("Copied");
    });

    it("UC-VITE-01 reports copy unavailable when the clipboard is missing", async () => {
      Object.defineProperty(navigator, "clipboard", { value: undefined, configurable: true });
      await start();
      copyButton().click();
      expect(copyButton().textContent).toBe("Copy unavailable");
    });
  });

  describe(`UC-VITE-I18N-01 ${tier} language negotiation and switch`, () => {
    it("UC-VITE-I18N-01 negotiates Spanish from the browser languages", async () => {
      await start({ languages: ["fr-FR", "es-MX"] });
      expect(document.documentElement.lang).toBe("es");
      expect(document.title).toBe("Plantilla Vite");
      expect(q("h1").textContent).toBe("Plantilla Vite");
      expect([...document.querySelectorAll("label")].map((label) => label.textContent)).toEqual([
        "Idioma",
        "Buscar en las preguntas frecuentes",
      ]);
      expect([...select().options].map((option) => [option.textContent, option.selected])).toEqual([
        ["English", false],
        ["Español", true],
      ]);
      expect(status()).toBe("3 preguntas");
      expect(copyButton().textContent).toBe("Copiar comando de instalación");
      expect(faqTexts()).toEqual(ES_FAQ);
    });

    it("UC-VITE-I18N-01 switching language updates every text and <html lang>", async () => {
      Object.defineProperty(navigator, "clipboard", { value: undefined, configurable: true });
      await start({ languages: ["en"] });
      copyButton().click();
      select().value = "es";
      select().dispatchEvent(new Event("change"));
      expect(toggles()).toHaveLength(0);
      expect(status()).toBe("Cargando preguntas…");
      expect(search().disabled).toBe(true);
      await vi.waitFor(() => expect(search().disabled).toBe(false));
      expect(document.documentElement.lang).toBe("es");
      expect(q("h1").textContent).toBe("Plantilla Vite");
      expect(copyButton().textContent).toBe("Copiar comando de instalación");
      expect(faqTexts()).toEqual(ES_FAQ);
      copyButton().click();
      expect(copyButton().textContent).toBe("Copia no disponible");
      type("zzz");
      expect(status()).toBe("No hay preguntas que coincidan.");
      type("");
      await switchTo("en");
      expect(document.documentElement.lang).toBe("en");
      expect(faqTexts()).toEqual(EN_FAQ);
    });
  });

  describe(`UC-VITE-I18N-N1 ${tier} unsupported language`, () => {
    it("UC-VITE-I18N-N1 falls back to English for unsupported languages", async () => {
      await start({ languages: ["fr-FR", "de"] });
      expect(document.documentElement.lang).toBe("en");
      expect(q("h1").textContent).toBe("Vite Template");
    });
  });

  describe(`UC-VITE-CONTENT-01 ${tier} remote content`, () => {
    it("UC-VITE-CONTENT-01 shows loading, then the remote FAQ", async () => {
      const body = JSON.stringify([
        { question: "Remote one?", answer: "Answer one." },
        { question: "Remote two?", answer: "Answer two." },
      ]);
      document.body.innerHTML = '<div id="app"></div>';
      const fetchSpy = respond({ remote: { status: 200, body } });
      const pending = mountApp({ remote: { status: 200, body } }, fetchSpy);
      expect(status()).toBe("Loading questions…");
      expect(search().disabled).toBe(true);
      await pending;
      expect(fetchSpy).toHaveBeenCalledWith(CONTENT_URL);
      expect(faqTexts()).toEqual([
        ["Remote one?", "Answer one."],
        ["Remote two?", "Answer two."],
      ]);
      expect(status()).toBe("2 questions");
      expect(search().disabled).toBe(false);
    });
  });

  describe(`UC-VITE-CONTENT-N1 ${tier} content errors are localised`, () => {
    it.each([
      ["non-2xx", { status: 500, body: "[]" }, "The questions could not be loaded."],
      ["not found", { status: 404, body: "[]" }, "The questions could not be loaded."],
      ["unreachable", "unreachable", "The questions could not be loaded."],
      ["invalid JSON", { status: 200, body: "not json" }, "The questions are not in the expected format."],
      ["not a list", { status: 200, body: '{"question":"q","answer":"a"}' }, "The questions are not in the expected format."],
      ["null entry", { status: 200, body: "[null]" }, "The questions are not in the expected format."],
      ["string entry", { status: 200, body: '["x"]' }, "The questions are not in the expected format."],
      ["numeric question", { status: 200, body: '[{"question":1,"answer":"a"}]' }, "The questions are not in the expected format."],
      ["missing answer", { status: 200, body: '[{"question":"q"}]' }, "The questions are not in the expected format."],
      ["empty JSON string", { status: 200, body: '""' }, "The questions are not in the expected format."],
    ] as const)("UC-VITE-CONTENT-N1 %s", async (_name, remote, message) => {
      await start({ remote });
      expect(status()).toBe(message);
      expect(toggles()).toHaveLength(0);
      expect(search().disabled).toBe(true);
    });

    it("UC-VITE-CONTENT-N1 error message follows the selected language", async () => {
      await start({ languages: ["es"], remote: { status: 503, body: "" } });
      expect(status()).toBe("No se pudieron cargar las preguntas.");
      await start({ languages: ["es"], remote: { status: 200, body: "{" } });
      expect(status()).toBe("Las preguntas no tienen el formato esperado.");
    });
  });
}
