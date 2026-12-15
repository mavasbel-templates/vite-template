/**
 * BuildOutputPort over the `vite build` output directory.
 */

import { AppError } from "../core/errors.ts";
import type { BuildFile } from "../core/leaks.ts";
import type { BuildOutputPort } from "../ports/buildOutputPort.ts";

export type ListFiles = (directory: string) => readonly string[];
export type ReadText = (path: string) => string;

export class DistDirectory implements BuildOutputPort {
  readonly #directory: string;
  readonly #listFiles: ListFiles;
  readonly #readText: ReadText;

  constructor(directory: string, listFiles: ListFiles, readText: ReadText) {
    this.#directory = directory;
    this.#listFiles = listFiles;
    this.#readText = readText;
  }

  files(): readonly BuildFile[] {
    let paths: readonly string[];
    try {
      paths = this.#listFiles(this.#directory);
    } catch {
      throw new AppError("missing", "error.dist-missing", { path: this.#directory });
    }
    return paths.map((path) => ({ path, text: this.#readText(path) }));
  }
}
