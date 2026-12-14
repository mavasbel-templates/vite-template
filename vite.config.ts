import { coverageConfigDefaults, defineConfig } from "vitest/config";

export default defineConfig({
  // Oxc handles TS/JSX transforms in Vite 8.
  oxc: {
    jsx: { runtime: "automatic" },
  },
  build: {
    target: "es2023",
    rolldownOptions: {
      output: {
        codeSplitting: {
          groups: [
            { name: "vendor", test: /node_modules/ },
            { name: "app", test: /\/src\/(core|mount)\.ts$/ },
          ],
        },
      },
    },
  },
  test: {
    environment: "jsdom",
    include: ["tests/**/*.test.ts"],
    coverage: {
      provider: "v8",
      include: ["src/**/*.ts"],
      exclude: [...coverageConfigDefaults.exclude],
      thresholds: {
        lines: 100,
        branches: 100,
        functions: 100,
        statements: 100,
      },
    },
  },
});
