/**
 * Parser for a JSON file shaped like KV-v2 read responses (pure):
 * `{"<path>": {"data": {"data": {"<key>": "<value>"}, "metadata": {...}}}}`.
 */

import { AppError, isRecord } from "@/core/errors.ts";

export type VaultData = ReadonlyMap<string, ReadonlyMap<string, string>>;

export function parseVaultShape(text: string): VaultData {
  let data: unknown;
  try {
    data = JSON.parse(text);
  } catch {
    throw new AppError("bad-input", "error.secrets-json", {});
  }
  if (!isRecord(data)) {
    throw new AppError("bad-input", "error.secrets-root", {});
  }
  const paths = new Map<string, ReadonlyMap<string, string>>();
  for (const [path, entry] of Object.entries(data)) {
    const inner: unknown = Object(Object(entry).data).data;
    if (!isRecord(inner)) {
      throw new AppError("bad-input", "error.secrets-shape", { path });
    }
    const values = new Map<string, string>();
    for (const [key, value] of Object.entries(inner)) {
      if (typeof value !== "string") {
        throw new AppError("bad-input", "error.secrets-value", { name: `${path}#${key}` });
      }
      values.set(key, value);
    }
    paths.set(path, values);
  }
  return paths;
}

/** Splits `<path>#<key>`; both parts must be non-empty. */
export function splitVaultName(name: string): readonly [string, string] {
  const hash = name.lastIndexOf("#");
  if (hash < 1 || hash === name.length - 1) {
    throw new AppError("bad-input", "error.secret-name", { name });
  }
  return [name.slice(0, hash), name.slice(hash + 1)];
}
