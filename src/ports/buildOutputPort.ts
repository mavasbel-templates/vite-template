import type { BuildFile } from "../core/leaks.ts";

/** The files `vite build` produced, read as text. */
export interface BuildOutputPort {
  files(): readonly BuildFile[];
}
