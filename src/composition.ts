/**
 * Composition root of the browser app. The only browser module that reads
 * `import.meta.env`. VITE_CONTENT_URL set: FAQ from that URL; else built-in FAQ.
 */

import { BundledContentSource } from "@/adapters/bundledContentSource.ts";
import type { FetchFunction } from "@/adapters/fetchContentSource.ts";
import { FetchContentSource } from "@/adapters/fetchContentSource.ts";
import { ImportedBundleLocale } from "@/adapters/importedBundleLocale.ts";
import type { MountPorts } from "@/mount.ts";
import { mount } from "@/mount.ts";

export interface AppConfig {
  readonly bundles: Readonly<Record<string, unknown>>;
  readonly contentUrl: string | undefined;
  readonly languages: readonly string[];
  readonly fetch: FetchFunction;
}

export function composeApp(config: AppConfig): MountPorts {
  const locale = new ImportedBundleLocale(config.bundles);
  locale.select(locale.negotiate(config.languages));
  const content = config.contentUrl
    ? new FetchContentSource(config.contentUrl, config.fetch)
    : new BundledContentSource(locale);
  return { locale, content };
}

export async function start(doc: Document): Promise<void> {
  const root = doc.querySelector<HTMLElement>("#app");
  if (root === null) {
    throw new Error("missing #app mount point");
  }
  const ports = composeApp({
    // Stryker disable next-line all: not mutable: Vite requires literal import.meta.glob arguments, so a mutant stops the file from compiling; the shipped locales are pinned by the e2e language scenarios.
    bundles: import.meta.glob("../locales/*.json", { eager: true, import: "default" }),
    contentUrl: import.meta.env.VITE_CONTENT_URL,
    languages: navigator.languages,
    fetch: (url) => fetch(url),
  });
  await mount(root, ports);
}
