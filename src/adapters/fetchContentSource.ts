/**
 * ContentSourcePort over HTTP. Unreachable or non-2xx is `missing`;
 * a body that is not a valid FAQ list is `bad-input`.
 */

import type { ContentResult } from "../core/content.ts";
import { MALFORMED, UNAVAILABLE, parseFaq } from "../core/content.ts";
import type { ContentSourcePort } from "../ports/contentSourcePort.ts";

export type FetchFunction = (url: string) => Promise<Response>;

export class FetchContentSource implements ContentSourcePort {
  readonly #url: string;
  readonly #fetch: FetchFunction;

  constructor(url: string, fetchFunction: FetchFunction) {
    this.#url = url;
    this.#fetch = fetchFunction;
  }

  async load(): Promise<ContentResult> {
    let response: Response;
    try {
      response = await this.#fetch(this.#url);
    } catch {
      return UNAVAILABLE;
    }
    if (!response.ok) {
      return UNAVAILABLE;
    }
    try {
      return parseFaq(await response.json());
    } catch {
      return MALFORMED;
    }
  }
}
