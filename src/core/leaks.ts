/**
 * Public-exposure check (pure): a secret must never reach the browser through a
 * `VITE_` variable or the build output. Findings carry names and paths only.
 */

import type { Message } from "@/core/errors.ts";

export const PUBLIC_PREFIX = "VITE_";

export interface NamedValue {
  readonly name: string;
  readonly value: string;
}

export interface BuildFile {
  readonly path: string;
  readonly text: string;
}

export function findLeaks(
  secrets: readonly NamedValue[],
  publicVariables: readonly NamedValue[],
  files: readonly BuildFile[],
): Message[] {
  const findings: Message[] = [];
  for (const secret of secrets) {
    const name = secret.name;
    const bare = name.slice(name.lastIndexOf("#") + 1);
    const hasValue = secret.value !== "";
    if (bare.startsWith(PUBLIC_PREFIX)) {
      findings.push({ key: "cli.leak.name-prefix", vars: { name } });
    }
    for (const variable of publicVariables) {
      if (variable.name === `${PUBLIC_PREFIX}${bare}`) {
        findings.push({ key: "cli.leak.name-env", vars: { name, variable: variable.name } });
      }
      if (hasValue && variable.value.includes(secret.value)) {
        findings.push({ key: "cli.leak.value-env", vars: { name, variable: variable.name } });
      }
    }
    for (const file of files) {
      if (file.text.includes(bare)) {
        findings.push({ key: "cli.leak.name-file", vars: { name, path: file.path } });
      }
      if (hasValue && file.text.includes(secret.value)) {
        findings.push({ key: "cli.leak.value-file", vars: { name, path: file.path } });
      }
    }
  }
  return findings;
}

export function publicVariables(env: Readonly<Record<string, string | undefined>>): NamedValue[] {
  return Object.entries(env)
    .filter(([name]) => name.startsWith(PUBLIC_PREFIX))
    .map(([name, value]) => ({ name, value: String(value) }));
}
