/**
 * vite-adapter: DOM presentation behind the core logic.
 * Accessibility: h1 then h2, labelled search, visible focus ring, aria-expanded.
 */

import type { FaqItem } from "./core.js";
import { filterFaq, installCommand } from "./core.js";

const FAQ: readonly FaqItem[] = [
  {
    question: "How do I start the dev server?",
    answer: "Run npm run dev and open the printed URL.",
  },
  {
    question: "How do I run the gates?",
    answer: "Run npm run typecheck, npm run lint, and npm test.",
  },
  {
    question: "How do I build for production?",
    answer: "Run npm run build, then npm run preview to serve dist/.",
  },
];

function element<K extends keyof HTMLElementTagNameMap>(
  tag: K,
  className?: string,
): HTMLElementTagNameMap[K] {
  const node = document.createElement(tag);
  if (className !== undefined) {
    node.className = className;
  }
  return node;
}

export function mount(root: HTMLElement): void {
  const main = element("main", "page");
  const heading = element("h1");
  heading.textContent = "Vite Template";
  main.append(heading);

  const label = element("label");
  label.htmlFor = "faq-search";
  label.textContent = "Search the FAQ";
  const search = element("input");
  search.id = "faq-search";
  search.type = "search";
  search.autocomplete = "off";
  main.append(label, search);

  const list = element("ul", "faq");
  list.id = "faq-list";
  main.append(list);

  const status = element("p", "status");
  status.setAttribute("role", "status");
  main.append(status);

  const install = element("pre");
  const code = element("code");
  const installText = installCommand("my-app");
  code.textContent = installText;
  install.append(code);
  const copy = element("button");
  copy.type = "button";
  copy.textContent = "Copy install command";
  copy.addEventListener("click", () => {
    if (navigator.clipboard === undefined) {
      copy.textContent = "Copy unavailable";
      return;
    }
    void navigator.clipboard.writeText(installText);
    copy.textContent = "Copied";
  });
  main.append(install, copy);

  const render = (items: readonly FaqItem[]): void => {
    list.replaceChildren();
    status.textContent =
      items.length === 0 ? "No matching questions." : `${items.length} questions`;
    for (const item of items) {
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
        const expanded = toggle.getAttribute("aria-expanded") === "true";
        const next = !expanded;
        toggle.setAttribute("aria-expanded", String(next));
        answer.hidden = !next;
      });
      question.append(toggle);
      row.append(question, answer);
      list.append(row);
    }
  };

  search.addEventListener("input", () => {
    render(filterFaq(FAQ, search.value));
  });

  render(FAQ);
  root.replaceChildren(main);
}

export { FAQ };
