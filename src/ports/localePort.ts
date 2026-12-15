import type { Vars } from "../core/errors.ts";

/** i18n: every user-facing string goes through this port. */
export interface LocalePort {
  tags(): readonly string[];
  negotiate(accepted: readonly string[]): string;
  select(tag: string): void;
  current(): string;
  translate(key: string, vars?: Vars): string;
}
