import { defineConfig } from "vitest/config";
import { SRC_ALIAS } from "./alias.ts";

/** Mutation gate: unit and component tests together kill Stryker mutants. */
export default defineConfig({
  resolve: { alias: SRC_ALIAS },
  test: {
    environment: "jsdom",
    include: [
      "tests/unit/**/*.test.ts",
      "tests/component/**/*.test.ts",
    ],
    testTimeout: 30000,
  },
});
