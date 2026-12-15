/**
 * A secret value that masks itself in strings, JSON and Node inspection.
 * Only `reveal()` returns the value.
 */

export function mask(value: string): string {
  return value.length > 8 ? `${value.slice(0, 4)}****` : "****";
}

export class Secret {
  readonly #value: string;

  constructor(value: string) {
    this.#value = value;
  }

  reveal(): string {
    return this.#value;
  }

  toString(): string {
    return mask(this.#value);
  }

  toJSON(): string {
    return this.toString();
  }

  [Symbol.for("nodejs.util.inspect.custom")](): string {
    return this.toString();
  }
}
