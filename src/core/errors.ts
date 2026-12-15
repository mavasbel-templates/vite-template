/**
 * Domain errors. A message is a locale key plus variables, so the core never
 * produces user-facing text and never carries a secret value.
 */

export type ErrorKind = "bad-input" | "missing" | "compliance";

export type Vars = Readonly<Record<string, string | number>>;

export interface Message {
  readonly key: string;
  readonly vars: Vars;
}

const EXIT_CODES: Readonly<Record<ErrorKind, number>> = {
  "bad-input": 2,
  missing: 3,
  compliance: 4,
};

export class AppError extends Error {
  readonly kind: ErrorKind;
  readonly key: string;
  readonly vars: Vars;
  readonly exitCode: number;

  constructor(kind: ErrorKind, key: string, vars: Vars) {
    super(key);
    this.kind = kind;
    this.key = key;
    this.vars = vars;
    this.exitCode = EXIT_CODES[kind];
  }
}

export function isRecord(value: unknown): value is Readonly<Record<string, unknown>> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}
