/**
 * SecretsPort over a JSON file shaped like KV-v2 read responses. No network.
 * Name = `<path>#<key>`. A path outside the allow-list is `compliance` and
 * writes one audit line (never the value).
 */

import { AppError } from "../core/errors.ts";
import { Secret } from "../core/secret.ts";
import type { VaultData } from "../core/vaultShape.ts";
import { parseVaultShape, splitVaultName } from "../core/vaultShape.ts";
import type { SecretsPort } from "../ports/secretsPort.ts";

export type ReadText = (path: string) => string;
export type AuditSink = (line: string) => void;

export class VaultShapeSecrets implements SecretsPort {
  readonly #data: VaultData;
  readonly #allowed: readonly string[];
  readonly #audit: AuditSink;

  constructor(path: string, allowedPaths: readonly string[], readText: ReadText, audit: AuditSink) {
    let text: string;
    try {
      text = readText(path);
    } catch {
      throw new AppError("missing", "error.secrets-file-missing", { path });
    }
    this.#data = parseVaultShape(text);
    this.#allowed = allowedPaths;
    this.#audit = audit;
  }

  names(): readonly string[] {
    return [...this.#data]
      .filter(([path]) => this.#allowed.includes(path))
      .flatMap(([path, values]) => [...values.keys()].map((key) => `${path}#${key}`));
  }

  get(name: string): Secret {
    const [path, key] = splitVaultName(name);
    if (!this.#allowed.includes(path)) {
      this.#audit(`audit event=secret-denied path=${path}`);
      throw new AppError("compliance", "error.secret-denied", { path });
    }
    const value = this.#data.get(path)?.get(key);
    if (value === undefined) {
      throw new AppError("missing", "error.secret-missing", { name });
    }
    return new Secret(value);
  }
}
