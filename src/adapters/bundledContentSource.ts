/**
 * ContentSourcePort over the built-in FAQ, translated through LocalePort.
 */

import type { ContentResult } from "../core/content.ts";
import type { ContentSourcePort } from "../ports/contentSourcePort.ts";
import type { LocalePort } from "../ports/localePort.ts";

const FAQ_IDS = ["dev", "gates", "build"] as const;

export class BundledContentSource implements ContentSourcePort {
  readonly #locale: LocalePort;

  constructor(locale: LocalePort) {
    this.#locale = locale;
  }

  async load(): Promise<ContentResult> {
    const items = FAQ_IDS.map((id) => ({
      question: this.#locale.translate(`faq.${id}.question`),
      answer: this.#locale.translate(`faq.${id}.answer`),
    }));
    return { ok: true, items };
  }
}
