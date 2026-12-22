/**
 * CLI inbound adapter for the public-exposure check (Node only).
 *   [--lang TAG] [--dist DIR]   fail with exit 4 when a secret name or value
 *                               reaches a VITE_ variable or the build output
 *   [--lang TAG] secret NAME    print the masked value of one secret
 * Errors map to exit codes through AppError; output never holds a secret value.
 */

import { AppError } from "@/core/errors.ts";
import type { NamedValue } from "@/core/leaks.ts";
import { findLeaks } from "@/core/leaks.ts";
import type { BuildOutputPort } from "@/ports/buildOutputPort.ts";
import type { LocalePort } from "@/ports/localePort.ts";
import type { SecretsPort } from "@/ports/secretsPort.ts";

export interface Io {
  out(line: string): void;
  err(line: string): void;
}

export interface CliPorts {
  readonly locale: LocalePort;
  readonly io: Io;
  readonly secrets: () => SecretsPort;
  readonly buildOutput: (directory: string) => BuildOutputPort;
  readonly publicVariables: readonly NamedValue[];
}

export function splitLanguage(argv: readonly string[]): {
  readonly lang: string | undefined;
  readonly rest: readonly string[];
} {
  if (argv[0] === "--lang" && argv.length > 1) {
    return { lang: argv[1], rest: argv.slice(2) };
  }
  return { lang: undefined, rest: argv };
}

function distDirectory(rest: readonly string[]): string {
  if (rest.length === 0) {
    return "dist";
  }
  if (rest.length === 2 && rest[0] === "--dist") {
    return String(rest[1]);
  }
  throw new AppError("bad-input", "error.usage", {});
}

function check(rest: readonly string[], ports: CliPorts): void {
  const { locale, io } = ports;
  const number = (value: number): string => new Intl.NumberFormat(locale.current()).format(value);
  const [command, name] = rest;
  if (command === "secret" && rest.length === 2) {
    const value = String(ports.secrets().get(String(name)));
    io.out(locale.translate("cli.secret", { name: String(name), value }));
    return;
  }
  const directory = distDirectory(rest);
  const secrets = ports.secrets();
  const named = secrets.names().map((secretName) => ({
    name: secretName,
    value: secrets.get(secretName).reveal(),
  }));
  const files = ports.buildOutput(directory).files();
  const findings = findLeaks(named, ports.publicVariables, files);
  for (const finding of findings) {
    io.err(locale.translate(finding.key, finding.vars));
  }
  if (findings.length > 0) {
    throw new AppError("compliance", "cli.leaks", { count: number(findings.length) });
  }
  io.out(
    locale.translate("cli.ok", {
      secrets: number(named.length),
      variables: number(ports.publicVariables.length),
      files: number(files.length),
    }),
  );
}

export function runCli(rest: readonly string[], ports: CliPorts): number {
  try {
    check(rest, ports);
    return 0;
  } catch (error) {
    if (!(error instanceof AppError)) {
      throw error;
    }
    ports.io.err(ports.locale.translate(error.key, error.vars));
    return error.exitCode;
  }
}
