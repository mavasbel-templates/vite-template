/**
 * LocalePort over bundles imported as modules, keyed by module path
 * (`.../locales/<tag>.json`), as `import.meta.glob(..., { eager: true, import: "default" })`
 * returns them. The browser equivalent of a locale directory.
 */

import type { Vars } from "../core/errors.ts";
import type { Catalog } from "../core/locale.ts";
import { DEFAULT_TAG, interpolate, lookup, negotiate, parseBundle, selectable } from "../core/locale.ts";
import type { LocalePort } from "../ports/localePort.ts";

export class ImportedBundleLocale implements LocalePort {
  readonly #catalog: Catalog;
  #current = DEFAULT_TAG;

  constructor(modules: Readonly<Record<string, unknown>>) {
    const catalog: Record<string, Catalog[string]> = {};
    for (const [path, data] of Object.entries(modules)) {
      const tag = path.slice(path.lastIndexOf("/") + 1).replace(".json", "");
      catalog[tag] = parseBundle(data, tag);
    }
    this.#catalog = catalog;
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
