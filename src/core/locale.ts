/**
 * Locale negotiation and translation lookup (pure).
 * Chain: exact tag, then base language, then DEFAULT_TAG.
 */

import { AppError, isRecord } from "@/core/errors.ts";
import type { Vars } from "@/core/errors.ts";

export type Bundle = Readonly<Record<string, string>>;
export type Catalog = Readonly<Record<string, Bundle>>;

export const DEFAULT_TAG = "en";

/** `es_MX.UTF-8` becomes `es-MX`; `de_DE@euro` becomes `de-DE`. */
export function normaliseTag(raw: string): string {
  const [language, region] = raw.replace(/[.@].*/, "").split(/[-_]/);
  const lower = String(language).toLowerCase();
  return region ? `${lower}-${region.toUpperCase()}` : lower;
}

export function baseLanguage(tag: string): string {
  const [base] = tag.split("-");
  return String(base);
}

export function negotiate(accepted: readonly string[], available: readonly string[]): string {
  for (const raw of accepted) {
    const tag = normaliseTag(raw);
    if (available.includes(tag)) {
      return tag;
    }
    const base = baseLanguage(tag);
    if (available.includes(base)) {
      return base;
    }
  }
  return DEFAULT_TAG;
}

export function parseBundle(data: unknown, tag: string): Bundle {
  if (!isRecord(data)) {
    throw new AppError("bad-input", "error.locale-bundle", { tag });
  }
  for (const [key, value] of Object.entries(data)) {
    if (typeof value !== "string") {
      throw new AppError("bad-input", "error.locale-value", { tag, key });
    }
  }
  return data as Bundle;
}

export function lookup(catalog: Catalog, tag: string, key: string): string {
  for (const candidate of [tag, baseLanguage(tag), DEFAULT_TAG]) {
    const bundle = catalog[candidate];
    if (bundle !== undefined && Object.hasOwn(bundle, key)) {
      return String(bundle[key]);
    }
  }
  throw new AppError("missing", "error.translation-missing", { key });
}

export function interpolate(template: string, vars: Vars): string {
  return template.replace(/\{(\w+)\}/g, (_match, name: string) => {
    if (!Object.hasOwn(vars, name)) {
      throw new AppError("bad-input", "error.placeholder", { name });
    }
    return String(vars[name]);
  });
}

export function selectable(catalog: Catalog, tag: string): string {
  if (!Object.hasOwn(catalog, tag)) {
    throw new AppError("bad-input", "error.language", { tag });
  }
  return tag;
}
