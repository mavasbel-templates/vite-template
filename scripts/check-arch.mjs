#!/usr/bin/env node
// Architecture gate (hexagonal layout). Exit 0 and "arch check: ok", else one
// line per violation and exit 1. Run from anywhere: node scripts/check-arch.mjs
import { readFileSync, readdirSync } from "node:fs";
import { dirname, join, relative, resolve } from "node:path";

const ROOT = resolve(import.meta.dirname, "..");
const IMPORT = /^\s*(?:import|export)\s[^'"]*?from\s+["']([^"']+)["']|^\s*import\s+["']([^"']+)["']/gm;
const ENV_READERS = {
  "import.meta.env": ["src/composition.ts"],
  "process.env": ["src/publicEnvComposition.ts"],
};
// Node-only modules: secrets must never reach the browser bundle.
const NODE_ONLY = /^src\/(publicEnv\w*|ports\/(secretsPort|buildOutputPort)|adapters\/(envFileSecrets|vaultShapeSecrets|distDirectory)|core\/(secret|envFile|vaultShape|leaks))\.ts$/;

const files = (dir) =>
  readdirSync(join(ROOT, dir), { recursive: true })
    .filter((name) => name.endsWith(".ts") && !name.endsWith(".d.ts"))
    .map((name) => join(dir, name));

const sources = [...files("src"), ...files("scripts")];
const relativeCandidates = [...sources, ...files("tests")];
const imports = new Map(
  sources.map((file) => {
    const text = readFileSync(join(ROOT, file), "utf8");
    const specs = [...text.matchAll(IMPORT)].map((match) => match[1] ?? match[2]);
    return [file, specs.map((spec) => {
      if (spec.startsWith("@/")) {
        const rest = spec.slice(2);
        return rest.startsWith("locales/") ? rest : `src/${rest}`;
      }
      return spec.startsWith(".") ? relative(ROOT, resolve(ROOT, dirname(file), spec)) : spec;
    })];
  }),
);

const violations = [];
for (const [file, targets] of imports) {
  for (const target of targets) {
    const local = target.startsWith("src/");
    if (file.startsWith("src/core/") && !target.startsWith("src/core/")) {
      violations.push(`${file}: core imports ${target} (core may import core only)`);
    }
    if (file.startsWith("src/ports/") && !target.startsWith("src/core/")) {
      violations.push(`${file}: port imports ${target} (ports may import core only)`);
    }
    if (file.startsWith("src/adapters/") && local && !/^src\/(core|ports)\//.test(target)) {
      violations.push(`${file}: adapter imports ${target} (adapters may import core and ports only)`);
    }
  }
  const text = readFileSync(join(ROOT, file), "utf8");
  const rawSpecs = [...text.matchAll(IMPORT)].map((match) => match[1] ?? match[2]);
  if (rawSpecs.some((spec) => spec.startsWith("."))) {
    violations.push(`${file}: relative import forbidden; use @/ or @tests/ aliases`);
  }
  for (const [reader, allowed] of Object.entries(ENV_READERS)) {
    if (text.includes(reader) && !allowed.includes(file)) {
      violations.push(`${file}: reads ${reader} (only ${allowed.join(", ")} may)`);
    }
  }
}

for (const file of relativeCandidates) {
  if (!imports.has(file)) {
    const text = readFileSync(join(ROOT, file), "utf8");
    const rawSpecs = [...text.matchAll(IMPORT)].map((match) => match[1] ?? match[2]);
    if (rawSpecs.some((spec) => spec.startsWith("."))) {
      violations.push(`${file}: relative import forbidden; use @/ or @tests/ aliases`);
    }
  }
}

const browser = new Set();
const visit = (file) => {
  if (browser.has(file) || !imports.has(file)) {
    return;
  }
  browser.add(file);
  for (const target of imports.get(file)) {
    visit(target);
  }
};
visit("src/index.ts");
for (const file of browser) {
  if (NODE_ONLY.test(file)) {
    violations.push(`${file}: Node-only module reachable from the browser entry src/index.ts`);
  }
}
if (browser.size < 2) {
  violations.push("src/index.ts: browser import graph not resolved");
}

for (const line of violations) {
  console.error(line);
}
console.log(violations.length === 0 ? "arch check: ok" : `arch check: ${violations.length} violation(s)`);
process.exitCode = violations.length === 0 ? 0 : 1;
