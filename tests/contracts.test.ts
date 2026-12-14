import { describe, expect, it } from "vitest";
import { installCommand } from "../src/core.js";
import { mount } from "../src/mount.js";

const EXPECTED_FAQ = [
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

function render(): HTMLElement {
  const root = document.createElement("div");
  mount(root);
  return root;
}

describe("UC-VITE-N1 core contracts", () => {
  it("pins the blank-prefix error message", () => {
    expect(() => installCommand("  ")).toThrow("prefix must not be empty or blank");
  });
});

describe("UC-VITE-01 render contract", () => {
  it("pins element classes, ids, roles and input attributes", () => {
    const root = render();
    const main = root.querySelector("main");
    expect(main?.className).toBe("page");
    const heading = root.querySelector("h1");
    expect(heading?.className).toBe("");
    expect(heading?.textContent).toBe("Vite Template");
    const label = root.querySelector("label");
    expect(label?.htmlFor).toBe("faq-search");
    expect(label?.textContent).toBe("Search the FAQ");
    const search = root.querySelector("input");
    expect(search?.type).toBe("search");
    expect(search?.autocomplete).toBe("off");
    const list = root.querySelector("ul");
    expect(list?.className).toBe("faq");
    expect(list?.id).toBe("faq-list");
    const status = root.querySelector("p.status");
    expect(status?.getAttribute("role")).toBe("status");
    expect(status?.textContent).toBe("3 questions");
  });

  it("renders the install command inside a pre>code and a copy button", () => {
    const root = render();
    const code = root.querySelector("pre > code");
    expect(code?.textContent).toBe(
      "npm create vite@latest my-app -- --template vanilla-ts",
    );
    const copy = root.querySelector("pre + button") as HTMLButtonElement;
    expect(copy.type).toBe("button");
    expect(copy?.textContent).toBe("Copy install command");
  });

  it("renders every FAQ question and its answer text", () => {
    const root = render();
    const toggles = [...root.querySelectorAll<HTMLButtonElement>("li > h2 > button")];
    expect(toggles.map((b) => b.textContent)).toEqual(EXPECTED_FAQ.map((f) => f.question));
    const answers = [...root.querySelectorAll("li > p")];
    expect(answers.map((p) => p.textContent)).toEqual(EXPECTED_FAQ.map((f) => f.answer));
    for (const toggle of toggles as HTMLButtonElement[]) {
      expect(toggle.type).toBe("button");
      expect(toggle.getAttribute("aria-expanded")).toBe("false");
    }
    for (const answer of answers) {
      expect((answer as HTMLElement).hidden).toBe(true);
    }
  });

  it("expands only the clicked answer", () => {
    const root = render();
    const toggle = root.querySelector("li > h2 > button") as HTMLButtonElement;
    const answer = root.querySelector("li > p") as HTMLParagraphElement;
    toggle.click();
    expect(toggle.getAttribute("aria-expanded")).toBe("true");
    expect(answer.hidden).toBe(false);
    toggle.click();
    expect(toggle.getAttribute("aria-expanded")).toBe("false");
    expect(answer.hidden).toBe(true);
  });

  it("copies the command and reports the copy state", async () => {
    const writes: string[] = [];
    Object.defineProperty(navigator, "clipboard", {
      configurable: true,
      value: { writeText: (text: string) => (writes.push(text), Promise.resolve()) },
    });
    const root = render();
    const copy = root.querySelector("pre + button") as HTMLButtonElement;
    copy.click();
    await Promise.resolve();
    expect(writes).toEqual(["npm create vite@latest my-app -- --template vanilla-ts"]);
    copy.click();
    await Promise.resolve();
    expect(copy.textContent).toBe("Copied");
  });
});
