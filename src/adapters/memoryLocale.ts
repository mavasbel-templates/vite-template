/**
 * LocalePort over bundles given as data at construction (`{ tag: bundle }`).
 * Used by the Node-side CLI, which imports the shipped bundles as JSON modules.
 */

import type { Vars } from "../core/errors.ts";
import type { Catalog } from "../core/locale.ts";
import { DEFAULT_TAG, interpolate, lookup, negotiate, parseBundle, selectable } from "../core/locale.ts";
import type { LocalePort } from "../ports/localePort.ts";

export class MemoryLocale implements LocalePort {
  readonly #catalog: Catalog;
  #current = DEFAULT_TAG;

  constructor(bundles: Readonly<Record<string, unknown>>) {
    this.#catalog = Object.fromEntries(
      Object.entries(bundles).map(([tag, data]) => [tag, parseBundle(data, tag)]),
    );
  }

  tags(): readonly string[] {
    return Object.keys(this.#catalog);
  }

  negotiate(accepted: readonly string[]): string {
    return negotiate(accepted, this.tags());
  }

  select(tag: string): void {
    this.#current = selectable(this.#catalog, tag);
  }

  current(): string {
    return this.#current;
  }

  translate(key: string, vars: Vars = {}): string {
    return interpolate(lookup(this.#catalog, this.#current, key), vars);
  }
}
