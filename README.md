# Vite Template

Gated Vite 8 starter in a hexagonal layout: TypeScript, Oxc transforms, Rolldown
code-splitting groups, English and Spanish UI through a locale port, FAQ content
from the bundle or a URL, and a Node-side check that no secret reaches the browser.

## Overview

`vite-template` is a small, fully gated browser app template. It renders a
searchable FAQ page with a language switch, a copyable install command and
localised loading, empty and error states.

What is included:

- Browser app: `index.html`, `src/index.ts`, `src/composition.ts`, `src/mount.ts`,
  `src/style.css`.
- Domain core with no DOM, Node or framework imports: FAQ filtering and install
  command (`src/core/faq.ts`), locale negotiation and lookup (`src/core/locale.ts`),
  FAQ validation (`src/core/content.ts`), domain errors (`src/core/errors.ts`) and
  masking plus leak detection for secrets (`src/core/secret.ts`,
  `src/core/envFile.ts`, `src/core/vaultShape.ts`, `src/core/leaks.ts`).
- Four outbound ports: `LocalePort`, `ContentSourcePort`, `SecretsPort` and
  `BuildOutputPort`.
- Adapters: `ImportedBundleLocale` and `MemoryLocale` (`LocalePort`),
  `FetchContentSource` and `BundledContentSource` (`ContentSourcePort`),
  `EnvFileSecrets` and `VaultShapeSecrets` (`SecretsPort`), `DistDirectory`
  (`BuildOutputPort`).
- Node-side public-exposure CLI (`scripts/check-public-env.ts` through
  `src/publicEnvComposition.ts` and `src/publicEnvCli.ts`) that fails when a secret
  name or value reaches a `VITE_` variable or a file in `dist/`.
- Gates for typecheck, lint, architecture, secret scanning, unit, component, live
  and e2e tests, 100 % coverage and mutation score, build/preview smoke, public-env
  check and README assets.
- Accessibility and OLED dark tokens in `src/style.css` (see
  [Architecture](#architecture)).

Boundaries: this is a static frontend template. It has no backend server, database
or network API. Secrets are handled only by the Node-side check and never reach
the browser bundle.

## Architecture

![2026-12-20-23-50-vite-template-class-browser](docs/design/2026-12-20-23-50-vite-template.drawio.svg)

The browser path is a composition root plus one inbound DOM adapter over four
ports. `src/composition.ts` is the only browser module that reads
`import.meta.env` (`VITE_CONTENT_URL`) and imports `../locales/*.json` through
Vite's `import.meta.glob`. `composeApp` creates a `LocalePort`
(`ImportedBundleLocale`), negotiates the browser languages, chooses
`FetchContentSource` when `VITE_CONTENT_URL` is set and `BundledContentSource`
otherwise, and returns `MountPorts` to `mount` in `src/mount.ts`. `mount` renders
the page through `LocalePort` and `ContentSourcePort` only; every visible string
goes through `locale.translate`, and `Intl.NumberFormat` formats counts in the
selected language.

| Layer | Path | Role |
|---|---|---|
| core | `src/core/faq.ts` | FAQ filtering, install command (`UC-VITE-01` / `UC-VITE-N1`) |
| core | `src/core/locale.ts` | tag normalisation (`es_MX.UTF-8` → `es-MX`), negotiation, lookup chain exact → base → `en`, placeholders |
| core | `src/core/content.ts` | FAQ list validation (`parseFaq`) |
| core | `src/core/secret.ts`, `src/core/envFile.ts`, `src/core/vaultShape.ts`, `src/core/leaks.ts` | masked `Secret`, secrets-file parsers, public-exposure findings |
| core | `src/core/errors.ts` | `AppError` (locale key + variables; exit 2 bad input, 3 missing, 4 compliance) |
| ports | `src/ports/localePort.ts`, `src/ports/contentSourcePort.ts`, `src/ports/secretsPort.ts`, `src/ports/buildOutputPort.ts` | interfaces |
| adapters | `src/adapters/importedBundleLocale.ts`, `src/adapters/memoryLocale.ts` | `LocalePort` over `locales/<tag>.json` modules / bundles given as data |
| adapters | `src/adapters/fetchContentSource.ts`, `src/adapters/bundledContentSource.ts` | `ContentSourcePort` over HTTP / the built-in FAQ |
| adapters | `src/adapters/envFileSecrets.ts`, `src/adapters/vaultShapeSecrets.ts` | `SecretsPort` over a `KEY=VALUE` file / a KV-v2-shaped JSON file (no network) |
| adapters | `src/adapters/distDirectory.ts` | `BuildOutputPort` over `dist/` |
| inbound | `src/mount.ts` | DOM adapter (page, language switch, search, copy button) |
| inbound | `src/publicEnvCli.ts` | CLI adapter of the public-exposure check |
| composition | `src/composition.ts` | browser root; the only module reading `import.meta.env` (`VITE_CONTENT_URL`) |
| composition | `src/publicEnvComposition.ts` | Node root; the only module reading `process.env` |
| entries | `src/index.ts`, `scripts/check-public-env.ts` | browser entry (loads `src/style.css` and calls `start(document)`), Node entry |

`scripts/check-arch.mjs` enforces: core imports core only; ports import core
only; adapters import core and ports only (never each other); only the two
composition roots read the environment; no Node-only (secrets) module is
reachable from `src/index.ts`.

Source imports use the `@/` alias (`@/…` → `src/…`, `@/locales/…` → `locales/…`); `npm run check:arch` rejects relative imports in `src/`, `tests/` and `scripts/` (`@tests/` maps to `tests/`). Node-side checker scripts load `scripts/alias-hooks.mjs`, which resolves the same alias at runtime.

### Node-side secrets and build output

![2026-12-20-23-50-vite-template-class-node](docs/design/2026-12-20-23-50-vite-template-class-node.drawio.svg)

The Node-side check is a second composition root, `src/publicEnvComposition.ts`,
never imported by the browser entry. It builds a `MemoryLocale` from the shipped
JSON bundles, selects the language from `--lang`, `APP_LOCALE`, `LC_ALL` or
`LANG`, and passes `LocalePort`, `SecretsPort`, `BuildOutputPort`, `Io` and the
public `VITE_` variables to `runCli` in `src/publicEnvCli.ts`. `composeSecrets`
chooses `EnvFileSecrets` or `VaultShapeSecrets` from `SECRETS_BACKEND`.
`findLeaks` in `src/core/leaks.ts` inspects each secret name and value against
`VITE_` variables and every `dist/` file; findings carry names and paths only.
A `Secret` masks itself in strings, JSON and `util.inspect`; only `reveal()` in
the check returns the raw value.

### Accessibility and design

Dark OLED tokens (`src/style.css`): background `#0F172A`, text `#F8FAFC`,
panel `#1E293B`, accent `#22C55E`; text contrast ≥ 4.5:1; visible focus ring;
`prefers-reduced-motion` removes transitions. Headings h1 → h2, labelled search,
`aria-expanded` toggles, a `role="status"` live region.

Language switching follows the ui-ux-pro-max guidance: a native `<select>` with a
visible "Language" label, language names written in their own language
("English", "Español", each option with its `lang`), no flag icons, `<html lang>`
and the page title updated on every switch, and counts formatted with
`Intl.NumberFormat` for the selected language.

Front-skill wiring: see `docs-reference/front-skill.md` for `uipro init --ai opencode`
and the documented vendored fallback for offline use (`UC-UX-01`).

## Request and data flow

![2026-12-20-23-50-vite-template-sequence-flow](docs/design/2026-12-20-23-50-vite-template-sequence-flow.drawio.svg)

The page starts when Vite serves the app (`npm run dev`, `npm run build` or
`npm run preview`) and executes `src/index.ts`, which calls `start(document)` in
`src/composition.ts` (messages 1–2). `start` finds `#app`, calls `composeApp`
with the imported locale bundles, `import.meta.env.VITE_CONTENT_URL`,
`navigator.languages` and `fetch`, and negotiates the starting language through
`LocalePort` (messages 3–4). `composeApp` picks a `ContentSourcePort`, and
`start` calls `mount(root, ports)` (message 5).

`mount` disables the search, shows the loading status and calls
`content.load()` (message 6). For `FetchContentSource`, `load()` fetches the URL
(message 7) and returns `{ ok: true, items }` for a 2xx JSON list of
`{ "question": string, "answer": string }` (messages 8–9); `BundledContentSource`
returns the translated built-in FAQ without a network call. On success, `mount`
translates the page labels, renders the FAQ list, status count, install command
and copy button, then re-enables search (messages 10–12).

On failure the adapter resolves `{ ok: false, kind }` instead of rejecting: an
unreachable URL or non-2xx response gives `kind: "missing"`, and invalid JSON or
a wrong body shape gives `kind: "bad-input"` (message 13). `mount` translates
`content.error.<kind>` through `LocalePort` (messages 14–15) and shows the
localised status message: "The questions could not be loaded." or "The questions
are not in the expected format." (Spanish equivalents in `locales/es.json`)
(message 16). Changing the language calls `locale.select`, updates texts and
`<html lang>`, and reloads content through the same `load()` path.

## Quickstart

Prerequisites: Node.js `26.15.0` is the tested version (`.nvmrc`, used by CI).
`package.json` `engines` declares `^22.18.0 || ^24.0.0 || >=26.0.0`, the minimum
this template relies on but does not test: the Node-side check runs a `.ts` file
with no flag and type stripping is enabled by default since Node v23.6.0 /
v22.18.0 ([Node.js TypeScript docs](https://nodejs.org/api/typescript.html#modules-typescript)).
Vitest `5.1.2` declares `^22.12.0 || ^24.0.0 || >=26.0.0`, which excludes 23.x and
25.x. `npm` comes with Node.

Pinned versions: Vite `8.4.3`, TypeScript `7.0.2`, Vitest `5.1.2`, Stryker
`10.1.1`. `vite.config.ts` sets `build.rolldownOptions.output.codeSplitting.groups`
and the `oxc` transform options.

```sh
npm ci
npm run dev                      # built-in FAQ; open the printed local URL
VITE_CONTENT_URL=https://content.example.invalid/faq.json npm run dev   # remote FAQ
```

Remote content is a JSON list of `{ "question": string, "answer": string }`.
A non-2xx response or an unreachable URL shows "The questions could not be
loaded."; a malformed body shows "The questions are not in the expected format."
(both localised).

Build and preview:

```sh
npm run build                    # runs typecheck, then vite build into dist/
npm run preview                  # serves dist/ on http://localhost:4318
```

`npm run build` prints the emitted files under `dist/` (`index.html`, CSS and
split JS chunks for `vendor` and `app`). `npm run preview` uses
`preview: { port: 4318, strictPort: true }` in `vite.config.ts`, so port 4318
must be free.

Configuration lives in `.env` (gitignored; copy `.env.example`). Every `VITE_`
variable is public because Vite inlines it into `dist/`.

| Variable | Side | Meaning |
|---|---|---|
| `VITE_CONTENT_URL` | browser (public) | URL of the remote FAQ JSON; unset uses the built-in FAQ |
| `SECRETS_BACKEND` | Node check | `envfile` (default) or `vault-shape` |
| `SECRETS_FILE` | Node check | secrets file path (default `.env`) |
| `SECRETS_ALLOWED_PATHS` | Node check | comma-separated allowed vault paths for `vault-shape` |
| `APP_LOCALE` | Node check | UI language, after `--lang` and before `LC_ALL` / `LANG` |

### Secrets never ship to the browser

Secrets live only in `.env` (gitignored) or a vault-shaped file read by the
Node-side check, never in a `VITE_` variable or in browser code:

```sh
SECRETS_FILE=.env npm run check:public-env                    # after npm run build
SECRETS_BACKEND=vault-shape SECRETS_FILE=vault.json SECRETS_ALLOWED_PATHS=app/api npm run check:public-env
npm run check:public-env -- --lang es secret API_TOKEN        # prints API_TOKEN=exam**** (masked)
```

The check exits 4 when a secret name or value appears in a `VITE_` variable or in
any file under `dist/` (or `--dist DIR`). Output holds names and paths only, never
values. Exit codes: 0 ok, 2 bad input, 3 missing file/secret/build output, 4 leak
or denied vault path (one `audit event=secret-denied path=<path>` line). With the
fixture secrets, a clean build prints:

```text
check-public-env: ok (2 secrets, 0 public variables, 4 build files)
```

## Tests and gates

One command per test tier:

```sh
npm run test:unit        # tests/unit, 100 % lines/branches/functions/statements over core+ports+adapters+inbound adapters
npm run test:component   # tests/component, fakes at the ports
npm run test:live        # tests/live, local node:http server and real files
npm run test:e2e         # tests/e2e, real composition roots + build/preview/subprocess smokes, 100 % over src/**/*.ts (composition.ts, index.ts, publicEnvComposition.ts included)
```

All gates:

```sh
npm run typecheck        # app + node tsconfigs
npm run lint             # oxlint
npm run test:unit && npm run test:component && npm run test:live && npm run test:e2e
npm run mutation         # Stryker, unit+component together kill mutants, break 100
npm run build
npm run preview          # http://localhost:4318
SECRETS_FILE=tests/fixtures/secrets.env npm run check:public-env
npm run check:arch
npm run check:secrets
npm run check:readme     # README sections, local links/images, diagram assets
```

Expected results: typecheck, lint, `check:arch` (`arch check: ok`),
`check:secrets` (`secrets check: ok`) and `check:readme` (`readme check: ok`)
exit 0 with no findings. `test:unit`, `test:component`, `test:live` and
`test:e2e` pass every scenario (unit and e2e print coverage at 100 %). `mutation`
prints a 100.00 % mutation score with 0 survived and 0 uncovered mutants.
`check:public-env` with the fixture secrets exits 0 with the line shown under
[Secrets never ship to the browser](#secrets-never-ship-to-the-browser). The
preview served by `npm run preview` contains `<div id="app"></div>`.

Mutation boundary: `npm run mutation` mutates `src/core/**`, `src/adapters/**`,
`src/mount.ts` and `src/publicEnvCli.ts`; its tests are `tests/unit` and
`tests/component` together (`vitest.mutation.config.ts`), with a 100 % score
threshold. E2e coverage is 100 % lines/branches/functions/statements over
`src/**/*.ts` (including `src/composition.ts`, `src/index.ts` and
`src/publicEnvComposition.ts`); e2e mutation is not run.

Scenario IDs in test titles: `UC-VITE-01`/`-N1`, `UC-VITE-I18N-01`/`-N1`,
`UC-VITE-CONTENT-01`/`-N1`, `UC-VITE-SECRETS-01`/`-N1`.

`npm run mutation` runs `scripts/mutation.mjs`: Stryker mutates a disposable
copy of the project under the OS temp directory, so nothing is left in the
project. The e2e build/preview smoke builds into its own temp directory and
previews on an OS-assigned free port; port 4318 is only for the manual and CI
preview.

CI (`.github/workflows/ci.yml`) runs on `ubuntu-26.04` with Node from `.nvmrc`:
`npm ci`, typecheck, lint, `check:arch`, `check:secrets`, unit, component, live,
e2e, build, a preview smoke on port 4318, the public-env check with
`SECRETS_FILE=tests/fixtures/secrets.env`, and `mutation`.

## Extension recipes

The architecture gate (`scripts/check-arch.mjs`) and the port boundaries shape
every change: core imports core only, ports import core only, adapters import
core and ports only, and only the composition roots read the environment.

### Add a port and adapter

1. Add the interface in `src/ports/<name>Port.ts`. Import only types or functions
   from `src/core/`; never import DOM, Node, an adapter or a framework.
2. Add the adapter in `src/adapters/<name>Adapter.ts` implementing that port.
   Import only from `src/core/` and `src/ports/`. If it is Node-only, keep it out
   of `src/index.ts` and add its path to `NODE_ONLY` in `scripts/check-arch.mjs`.
3. Wire the adapter in `src/composition.ts` (browser) or
   `src/publicEnvComposition.ts` (Node). These are the only modules allowed to
   read `import.meta.env` / `process.env`.
4. Add the port to the inbound adapter that uses it (`MountPorts` in
   `src/mount.ts` or `CliPorts` in `src/publicEnvCli.ts`).
5. Add positive and negative tests in the tiers that cover it: unit over the
   adapter and core functions, component with a fake at the port, live when a
   real file/server is involved, e2e when composition or the build is involved.
6. Run `npm run check:arch`, `npm run test`, `npm run mutation` and `npm run build`.

### Add a content source

1. Implement `ContentSourcePort` (`src/ports/contentSourcePort.ts`) with
   `load(): Promise<ContentResult>`. Keep failures as results: return
   `{ ok: false, kind: "missing" | "bad-input" }` and never reject.
2. Validate untrusted data with `parseFaq` from `src/core/content.ts`; return
   `MALFORMED` for a wrong shape and `UNAVAILABLE` for transport failures.
3. Choose the adapter in `composeApp` (`src/composition.ts`) based on a new
   public setting read from `import.meta.env`, or replace the selection rule for
   `VITE_CONTENT_URL`. Add the variable name to `src/vite-env.d.ts` and
   `.env.example` (names only, no values).
4. Add unit cases for success and each failure kind, a component case over a
   fake `ContentSourcePort`, and a live case if it reads a real resource.
   `mount.ts` already shows `content.error.<kind>` through `LocalePort`, so add
   any new error kind keys to every file in `locales/`.

### Add a locale

1. Copy `locales/en.json` to `locales/<tag>.json` and translate every key; keep
   the same key set (`tests/unit/locale.test.ts` checks that all shipped bundles
   have equal keys).
2. Add `lang.<tag>` with the language's own name to the bundles so the selector
   option is translated (`src/mount.ts` uses `lang.${option.value}`).
3. The browser composition root imports `../locales/*.json` through
   `import.meta.glob`, so the new file is picked up without code changes.
   `MemoryLocale` in `src/publicEnvComposition.ts` imports `en` and `es`
   explicitly; add an import there for the Node-side check to translate the new
   language too.
4. Add or extend live tests in `tests/live/locale.test.ts` and UI cases in
   `tests/support/ui.ts`; run all gates.

### Add a secret adapter

1. Implement `SecretsPort` (`src/ports/secretsPort.ts`) in a new Node-only
   `src/adapters/<name>Secrets.ts`: `names()` lists readable names and
   `get(name)` returns a `Secret` from `src/core/secret.ts`. Throw `AppError`
   (`src/core/errors.ts`) with a locale key for missing files, missing secrets
   and denied paths; never include a secret value in an error or log line.
2. For a file-backed adapter, parse through a pure parser in `src/core/` (as
   `parseEnvFile` and `parseVaultShape` do) and inject `readText` so unit tests
   stay in memory.
3. Register the adapter in `composeSecrets` (`src/publicEnvComposition.ts`),
   selected by `SECRETS_BACKEND`, and add its `src/` path to `NODE_ONLY` in
   `scripts/check-arch.mjs`.
4. Add fake fixtures under `tests/fixtures/` and tests in `tests/unit`,
   `tests/component`, `tests/live` (real files) and `tests/e2e` (through
   `scripts/check-public-env.ts`), including a denied-path case with its audit
   line and a leak case that exits 4 without printing a value.
5. Add any new locale keys to every bundle and run all gates.

## Use recommendations

Use this template when you want a browser-only Vite app with a strict hexagonal
layout, no runtime framework, full test tiers and mutation-tested core logic,
localised UI, and a guard that prevents Node-side secrets from entering the
browser bundle.

Do not use it when you need a backend API, server-side persistence, SSR or a
component framework out of the box; start from a backend template or add routes
and a UI layer as new adapters with their own tests.

Do:

- Put pure rules, validation and parsing in `src/core/`; define contracts in
  `src/ports/`; keep I/O in `src/adapters/` and wiring in `src/composition.ts` or
  `src/publicEnvComposition.ts`.
- Treat every `VITE_` variable as public. Keep secrets in `.env` (gitignored) or
  a vault-shaped file read only by the Node-side check, and commit only names in
  `.env.example`.
- Run `npm run build` before `npm run check:public-env`, and run the whole gate
  list before publishing.
- Add a negative case for every new behaviour in the tiers it touches; keep unit
  and e2e coverage at 100 % and mutation at 100 %.
- Keep new tests under the existing `UC-VITE-*` scenario naming pattern.

Don't:

- Import Node built-ins, adapters or environment reads into core, ports or the
  browser entry.
- Expose secret values in errors, audit lines or `console` output; print only
  names and paths.
- Put secrets in `VITE_CONTENT_URL` or any other `VITE_` variable.
- Lower coverage, mutation or gate thresholds; fix or remove the untested code
  instead.
- Add a speculative abstraction until a use case needs a second production
  implementation.

## Troubleshooting

| Symptom | Cause and fix |
|---|---|
| `npm run preview` exits because port 4318 is in use | `strictPort: true` fails instead of choosing another port. Stop the process using 4318, or run `npm run preview -- --port <free-port>`. |
| Dev page shows "The questions could not be loaded." | Remote `VITE_CONTENT_URL` returned non-2xx or was unreachable; the adapter maps it to `kind: "missing"`. Check the URL and network, or unset the variable to use the built-in FAQ. |
| Dev page shows "The questions are not in the expected format." | Remote JSON is not a list of objects with string `question` and `answer`; the adapter returns `kind: "bad-input"`. Fix the JSON shape. |
| `check-public-env` exits 4 with `audit event=secret-denied` | The requested vault path is not in `SECRETS_ALLOWED_PATHS` for `vault-shape`. Add the allowed path if access is intended; the denied value is never printed. |
| `check-public-env` exits 4 with finding lines | A secret name or value appears in a `VITE_` variable or under `dist/`. Remove the `VITE_` variable or secret from browser code, rebuild, and rerun. |
| `check-public-env` exits 3 `build output not found` or `secrets file not found` | Run `npm run build` first, or set `SECRETS_FILE` (and `--dist DIR`) to an existing path. |
| `check-public-env` exits 2 `SECRETS_BACKEND must be envfile or vault-shape` | Set `SECRETS_BACKEND` to `envfile` or `vault-shape` (or leave it unset for `envfile`). |
| `npm run check:arch` reports a violation | A file imports outside its layer, a non-composition module reads the environment, or a Node-only module became reachable from `src/index.ts`. Move the import to an adapter or composition root, or fix the wiring. |
| `error.translation-missing` or `error.placeholder` in tests/UI | A locale bundle lacks a key or a placeholder variable. Add the key to every file in `locales/` or pass the missing variable to `translate`. |
| `npm run mutation` fails below 100 % | An added or changed core/adapter/`mount`/`publicEnvCli` mutant survived. Add a killing test under `tests/unit` or `tests/component`; do not lower the break threshold. |
| Node fails to run `scripts/check-public-env.ts` with a type syntax error | Node is older than the supported engine range. Use Node `26.15.0` (`.nvmrc`) or a version allowed by `package.json` `engines`. |
| `npm run check:readme` fails | README is missing a required `##` section, a relative link/image target, a `.drawio` SVG export, or an embedded `.drawio` source. Fix the README or export the diagram with `drawio -x -f svg -e`. |

## License

Apache License 2.0. See [LICENSE](LICENSE) for the full terms.
