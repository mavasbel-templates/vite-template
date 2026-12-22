import { defineConfig } from "vite";
import { SRC_ALIAS } from "./alias.ts";

export default defineConfig({
  resolve: { alias: SRC_ALIAS },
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
            { name: "app", test: /\/src\/(core|adapters)\/|\/src\/mount\.ts$/ },
          ],
        },
      },
    },
  },
  preview: { port: 4318, strictPort: true },
});
