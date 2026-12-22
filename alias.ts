import { fileURLToPath } from "node:url";

export const SRC_ALIAS = [
  { find: "@/locales", replacement: fileURLToPath(new URL("./locales", import.meta.url)) },
  { find: "@", replacement: fileURLToPath(new URL("./src", import.meta.url)) },
];
