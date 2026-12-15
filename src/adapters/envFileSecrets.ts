/**
 * SecretsPort over a `KEY=VALUE` file. Missing file or key is `missing`.
 */

import { AppError } from "../core/errors.ts";
import { parseEnvFile } from "../core/envFile.ts";
import { Secret } from "../core/secret.ts";
import type { SecretsPort } from "../ports/secretsPort.ts";

export type ReadText = (path: string) => string;

export class EnvFileSecrets implements SecretsPort {
  readonly #entries: ReadonlyMap<string, string>;

  constructor(path: string, readText: ReadText) {
    let text: string;
    try {
      text = readText(path);
    } catch {
      throw new AppError("missing", "error.secrets-file-missing", { path });
    }
    this.#entries = parseEnvFile(text);
  }

  names(): readonly string[] {
    return [...this.#entries.keys()];
  }

  get(name: string): Secret {
    const value = this.#entries.get(name);
    if (value === undefined) {
      throw new AppError("missing", "error.secret-missing", { name });
    }
    return new Secret(value);
  }
}
