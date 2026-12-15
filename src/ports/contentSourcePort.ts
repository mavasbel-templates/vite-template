import type { ContentResult } from "../core/content.ts";

/** Where the FAQ items come from. Failures are results, never rejections. */
export interface ContentSourcePort {
  load(): Promise<ContentResult>;
}
