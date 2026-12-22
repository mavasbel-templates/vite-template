/** Fakes at the ports: plain objects implementing the port interfaces. */

import type { ContentResult } from "@/core/content.ts";
import { AppError } from "@/core/errors.ts";
import type { Vars } from "@/core/errors.ts";
import type { BuildFile } from "@/core/leaks.ts";
import { Secret } from "@/core/secret.ts";
import type { BuildOutputPort } from "@/ports/buildOutputPort.ts";
import type { ContentSourcePort } from "@/ports/contentSourcePort.ts";
import type { LocalePort } from "@/ports/localePort.ts";
import type { SecretsPort } from "@/ports/secretsPort.ts";

/** Translates to `tag:key(vars)` so tests see exactly which key was used. */
export function fakeLocale(tags: readonly string[] = ["en", "es"]): LocalePort {
  let current = "en";
  return {
    tags: () => tags,
    negotiate: (accepted) => accepted.find((tag) => tags.includes(tag)) ?? "en",
    select: (tag) => {
      current = tag;
    },
    current: () => current,
    translate: (key: string, vars: Vars = {}) => `${current}:${key}${Object.keys(vars).length === 0 ? "" : JSON.stringify(vars)}`,
  };
}

export function fakeContent(result: ContentResult): ContentSourcePort {
  return { load: async () => result };
}

export function fakeSecrets(values: Readonly<Record<string, string>>): SecretsPort {
  return {
    names: () => Object.keys(values),
    get: (name) => {
      const value = values[name];
      if (value === undefined) {
        throw new AppError("missing", "error.secret-missing", { name });
      }
      return new Secret(value);
    },
  };
}

export function fakeBuild(files: readonly BuildFile[]): BuildOutputPort {
  return { files: () => files };
}
