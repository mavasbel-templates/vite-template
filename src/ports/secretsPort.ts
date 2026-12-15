import type { Secret } from "../core/secret.ts";

/** Node-side only: secrets never ship to the browser. */
export interface SecretsPort {
  /** Every readable secret name, so the public-exposure check can scan them all. */
  names(): readonly string[];
  get(name: string): Secret;
}
