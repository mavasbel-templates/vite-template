/**
 * FAQ content validation (pure). Malformed data is `bad-input`.
 */

import type { ErrorKind } from "@/core/errors.ts";
import type { FaqItem } from "@/core/faq.ts";

export type ContentResult =
  | { readonly ok: true; readonly items: readonly FaqItem[] }
  | { readonly ok: false; readonly kind: ErrorKind };

export const MALFORMED: ContentResult = { ok: false, kind: "bad-input" };
export const UNAVAILABLE: ContentResult = { ok: false, kind: "missing" };

export function parseFaq(data: unknown): ContentResult {
  if (!Array.isArray(data)) {
    return MALFORMED;
  }
  const items: FaqItem[] = [];
  for (const entry of data) {
    const item = Object(entry) as Readonly<Record<string, unknown>>;
    if (typeof item.question !== "string" || typeof item.answer !== "string") {
      return MALFORMED;
    }
    items.push({ question: item.question, answer: item.answer });
  }
  return { ok: true, items };
}
