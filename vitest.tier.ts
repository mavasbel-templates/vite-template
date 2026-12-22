import { coverageConfigDefaults, defineConfig } from "vitest/config";
import type { ViteUserConfig } from "vitest/config";
import { SRC_ALIAS } from "./alias.ts";

export const UNIT_SCOPE = [
  "src/core/**/*.ts",
  "src/ports/**/*.ts",
  "src/adapters/**/*.ts",
  "src/mount.ts",
  "src/publicEnvCli.ts",
];
export const WHOLE_SCOPE = ["src/**/*.ts"];

/** One Vitest config per test tier; `coverage` = files that must reach 100 %. */
export function tierConfig(include: string[], coverage: string[]): ViteUserConfig {
  return defineConfig({
    resolve: { alias: SRC_ALIAS },
    test: {
      environment: "jsdom",
      include,
      testTimeout: 30000,
      coverage: {
        provider: "v8",
        include: coverage,
        exclude: [...coverageConfigDefaults.exclude, "src/**/*.d.ts"],
        reportsDirectory: "reports/coverage",
        thresholds: { lines: 100, branches: 100, functions: 100, statements: 100 },
      },
    },
  });
}
