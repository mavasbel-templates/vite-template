import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { mount } from "../src/mount.js";

function input(): HTMLInputElement {
  const node = document.querySelector<HTMLInputElement>("#faq-search");
  if (node === null) {
    throw new Error("search input missing");
  }
  return node;
}

function toggles(): HTMLButtonElement[] {
  return Array.from(document.querySelectorAll<HTMLButtonElement>("li button"));
}

describe("UC-VITE-01 mount", () => {
  beforeEach(() => {
    document.body.innerHTML = '<div id="app"></div>';
    const app = document.querySelector<HTMLElement>("#app");
    if (app === null) {
      throw new Error("app missing");
    }
    mount(app);
  });

  afterEach(() => {
    document.body.innerHTML = "";
    vi.restoreAllMocks();
  });

  it("renders heading order, labelled search and status", () => {
    expect(document.querySelector("h1")?.textContent).toBe("Vite Template");
    expect(document.querySelectorAll("h2")).toHaveLength(3);
    expect(document.querySelector("label")?.htmlFor).toBe("faq-search");
    expect(document.querySelector('[role="status"]')?.textContent).toBe("3 questions");
  });

  it("expands and collapses a question", () => {
    const [toggle] = toggles();
    expect(toggle?.getAttribute("aria-expanded")).toBe("false");
    toggle?.click();
    expect(toggle?.getAttribute("aria-expanded")).toBe("true");
    expect(toggle?.parentElement?.nextElementSibling?.hasAttribute("hidden")).toBe(false);
    toggle?.click();
    expect(toggle?.getAttribute("aria-expanded")).toBe("false");
    expect(toggle?.parentElement?.nextElementSibling?.hasAttribute("hidden")).toBe(true);
  });

  it("filters the list as the user types", () => {
    input().value = "start";
    input().dispatchEvent(new Event("input"));
    expect(document.querySelectorAll("h2")).toHaveLength(1);
    expect(document.querySelector('[role="status"]')?.textContent).toBe("1 questions");
  });

  it("shows a no-results status", () => {
    input().value = "zebra";
    input().dispatchEvent(new Event("input"));
    expect(document.querySelectorAll("h2")).toHaveLength(0);
    expect(document.querySelector('[role="status"]')?.textContent).toBe(
      "No matching questions.",
    );
  });

  it("copies the install command when the clipboard exists", () => {
    const writeText = vi.fn().mockResolvedValue(undefined);
    Object.defineProperty(navigator, "clipboard", {
      value: { writeText },
      configurable: true,
    });
    const copy = Array.from(document.querySelectorAll("button")).find(
      (node) => node.textContent === "Copy install command",
    );
    copy?.click();
    expect(writeText).toHaveBeenCalledWith(
      "npm create vite@latest my-app -- --template vanilla-ts",
    );
    expect(copy?.textContent).toBe("Copied");
  });

  it("reports copy unavailable when the clipboard is missing", () => {
    Object.defineProperty(navigator, "clipboard", {
      value: undefined,
      configurable: true,
    });
    const copy = Array.from(document.querySelectorAll("button")).find(
      (node) => node.textContent === "Copy install command",
    );
    copy?.click();
    expect(copy?.textContent).toBe("Copy unavailable");
  });
});
