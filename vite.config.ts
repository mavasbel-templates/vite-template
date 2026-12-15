import { defineConfig } from "vite";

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
            { name: "app", test: /\/src\/(core|adapters)\/|\/src\/mount\.ts$/ },
          ],
        },
      },
    },
  },
  preview: { port: 4318, strictPort: true },
});
