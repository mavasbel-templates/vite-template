/**
 * DOM inbound adapter. Accessibility: h1 then h2, labelled language switch and
 * search, `<html lang>` follows the selected language, language names shown as
 * text (no flags), visible focus ring, aria-expanded, status live region.
 * Every user-facing string goes through LocalePort.
 */

import type { FaqItem } from "./core/faq.ts";
import { filterFaq, installCommand, nextExpanded } from "./core/faq.ts";
import type { ContentSourcePort } from "./ports/contentSourcePort.ts";
import type { LocalePort } from "./ports/localePort.ts";

export interface MountPorts {
  readonly locale: LocalePort;
  readonly content: ContentSourcePort;
}

export async function mount(root: HTMLElement, ports: MountPorts): Promise<void> {
  const { locale, content } = ports;
  const doc = root.ownerDocument;
  const t = locale.translate.bind(locale);
  const element = <K extends keyof HTMLElementTagNameMap>(
    tag: K,
    className = "",
  ): HTMLElementTagNameMap[K] => {
    const node = doc.createElement(tag);
    node.className = className;
    return node;
  };

  const main = element("main", "page");
  const heading = element("h1");

  const languageLabel = element("label");
  languageLabel.htmlFor = "lang-select";
  const language = element("select");
  language.id = "lang-select";
  const options = locale.tags().map((tag) => {
    const option = element("option");
    option.value = tag;
    option.lang = tag;
    return option;
  });
  language.append(...options);

  const searchLabel = element("label");
  searchLabel.htmlFor = "faq-search";
  const search = element("input");
  search.id = "faq-search";
  search.type = "search";
  search.autocomplete = "off";

  const list = element("ul", "faq");
  list.id = "faq-list";
  const status = element("p", "status");
  status.setAttribute("role", "status");

  const install = element("pre");
  const code = element("code");
  const installText = installCommand("my-app");
  code.textContent = installText;
  install.append(code);
  const copy = element("button");
  copy.type = "button";
  copy.addEventListener("click", () => {
    if (navigator.clipboard === undefined) {
      copy.textContent = t("copy.unavailable");
      return;
    }
    void navigator.clipboard.writeText(installText);
    copy.textContent = t("copy.done");
  });

  main.append(heading, languageLabel, language, searchLabel, search, list, status, install, copy);

  let items: readonly FaqItem[];
  const count = (value: number): string => new Intl.NumberFormat(locale.current()).format(value);

  const renderList = (): void => {
    const shown = filterFaq(items, search.value);
    list.replaceChildren();
    status.textContent =
      shown.length === 0 ? t("status.empty") : t("status.count", { count: count(shown.length) });
    for (const item of shown) {
      const row = element("li");
      const question = element("h2");
      const toggle = element("button");
      toggle.type = "button";
      toggle.textContent = item.question;
      toggle.setAttribute("aria-expanded", "false");
      const answer = element("p");
      answer.textContent = item.answer;
      answer.hidden = true;
      toggle.addEventListener("click", () => {
        const next = nextExpanded(toggle.getAttribute("aria-expanded") === "true");
        toggle.setAttribute("aria-expanded", String(next));
        answer.hidden = !next;
      });
      question.append(toggle);
      row.append(question, answer);
      list.append(row);
    }
  };

  const applyText = (): void => {
    const current = locale.current();
    doc.documentElement.lang = current;
    doc.title = t("app.title");
    heading.textContent = t("app.title");
    languageLabel.textContent = t("lang.label");
    for (const option of options) {
      option.textContent = t(`lang.${option.value}`);
      option.selected = option.value === current;
    }
    searchLabel.textContent = t("search.label");
    copy.textContent = t("copy.label");
  };

  const load = async (): Promise<void> => {
    list.replaceChildren();
    search.disabled = true;
    status.textContent = t("status.loading");
    const result = await content.load();
    if (result.ok) {
      items = result.items;
      search.disabled = false;
      renderList();
      return;
    }
    status.textContent = t(`content.error.${result.kind}`);
  };

  search.addEventListener("input", renderList);
  language.addEventListener("change", () => {
    locale.select(language.value);
    applyText();
    void load();
  });

  applyText();
  root.replaceChildren(main);
  await load();
}
