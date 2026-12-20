import { defineConfig } from "vitest/config";

/** Mutation gate: unit and component tests together kill Stryker mutants. */
export default defineConfig({
  test: {
    environment: "jsdom",
    include: [
      "tests/unit/**/*.test.ts",
      "tests/component/**/*.test.ts",
    ],
    testTimeout: 30000,
  },
});
