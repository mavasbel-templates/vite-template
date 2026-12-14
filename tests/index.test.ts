import { describe, expect, it, vi } from "vitest";

describe("UC-VITE-N1 entry guards", () => {
  it("throws when the mount point is missing", async () => {
    vi.resetModules();
    document.body.innerHTML = "";
    await expect(import("../src/index.js")).rejects.toThrow("missing #app mount point");
  });

  it("mounts when the mount point exists", async () => {
    vi.resetModules();
    document.body.innerHTML = '<div id="app"></div>';
    await import("../src/index.js");
    expect(document.querySelector("h1")?.textContent).toBe("Vite Template");
  });
});
