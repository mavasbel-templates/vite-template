/**
 * `KEY=VALUE` secrets file parser (pure). Optional `export `, `#` comments,
 * blank lines, single or double quoted values, no interpolation.
 * Errors carry the line number only, never the value.
 */

import { AppError } from "@/core/errors.ts";

const KEY = /^[A-Za-z_][A-Za-z0-9_]*$/;

function malformed(line: number): AppError {
  return new AppError("bad-input", "error.secrets-line", { line });
}

function unquote(value: string, line: number): string {
  const quote = value.slice(0, 1);
  if (quote !== '"' && quote !== "'") {
    return value;
  }
  if (value.length < 2 || !value.endsWith(quote)) {
    throw malformed(line);
  }
  return value.slice(1, -1);
}

export function parseEnvFile(text: string): ReadonlyMap<string, string> {
  const entries = new Map<string, string>();
  text.split("\n").forEach((raw, index) => {
    const line = raw.trim();
    if (line === "" || line.startsWith("#")) {
      return;
    }
    const body = line.startsWith("export ") ? line.slice(7) : line;
    const equals = body.indexOf("=");
    const key = body.slice(0, equals);
    if (equals === -1 || !KEY.test(key)) {
      throw malformed(index + 1);
    }
    entries.set(key, unquote(body.slice(equals + 1), index + 1));
  });
  return entries;
}
