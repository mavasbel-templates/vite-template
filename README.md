# Vite Template

Gated Vite 8 starter in hexagonal layout: TypeScript, Oxc transforms, Rolldown
code-splitting groups, English and Spanish UI through a locale port, FAQ content
from the bundle or a URL, and a Node-side check that no secret reaches the browser.

## Quickstart

```sh
npm ci
npm run dev                      # built-in FAQ
VITE_CONTENT_URL=https://content.example.invalid/faq.json npm run dev   # remote FAQ
```

Remote content is a JSON list of `{ "question": string, "answer": string }`.
A non-2xx response or an unreachable URL shows "The questions could not be
loaded."; a malformed body shows "The questions are not in the expected format."
(both localised).

## Architecture

| Layer | Path | Role |
|---|---|---|
| core | `src/core/faq.ts` | FAQ filtering, install command (`UC-VITE-01` / `UC-VITE-N1`) |
| core | `src/core/locale.ts` | tag normalisation (`es_MX.UTF-8` → `es-MX`), negotiation, lookup chain exact → base → `en`, placeholders |
| core | `src/core/content.ts` | FAQ list validation |
| core | `src/core/secret.ts`, `src/core/envFile.ts`, `src/core/vaultShape.ts`, `src/core/leaks.ts` | masked `Secret`, secrets-file parsers, public-exposure findings |
| core | `src/core/errors.ts` | `AppError` (locale key + variables; exit 2 bad input, 3 missing, 4 compliance) |
| ports | `src/ports/localePort.ts`, `src/ports/contentSourcePort.ts`, `src/ports/secretsPort.ts`, `src/ports/buildOutputPort.ts` | interfaces |
| adapters | `src/adapters/importedBundleLocale.ts`, `src/adapters/memoryLocale.ts` | LocalePort over `locales/<tag>.json` modules / bundles given as data |
| adapters | `src/adapters/fetchContentSource.ts`, `src/adapters/bundledContentSource.ts` | ContentSourcePort over HTTP / the built-in FAQ |
| adapters | `src/adapters/envFileSecrets.ts`, `src/adapters/vaultShapeSecrets.ts` | SecretsPort over a `KEY=VALUE` file / a KV-v2-shaped JSON file (no network) |
| adapters | `src/adapters/distDirectory.ts` | BuildOutputPort over `dist/` |
| inbound | `src/mount.ts` | DOM adapter (page, language switch, search, copy button) |
| inbound | `src/publicEnvCli.ts` | CLI adapter of the public-exposure check |
| composition | `src/composition.ts` | browser root; the only module reading `import.meta.env` (`VITE_CONTENT_URL`) |
| composition | `src/publicEnvComposition.ts` | Node root; the only module reading `process.env` |
| entries | `src/index.ts`, `scripts/check-public-env.ts` | browser entry, Node entry |

`scripts/check-arch.mjs` enforces: core imports core only; ports import core
only; adapters import core and ports only (never each other); only the two
composition roots read the environment; no Node-only (secrets) module is
reachable from `src/index.ts`.

### Secrets never ship to the browser

Every `VITE_` variable is public: Vite inlines it into `dist/`. Secrets live only
in `.env` (gitignored) or a vault-shaped file read by the Node-side check:

```sh
SECRETS_FILE=.env npm run check:public-env                    # after npm run build
SECRETS_BACKEND=vault-shape SECRETS_FILE=vault.json SECRETS_ALLOWED_PATHS=app/api npm run check:public-env
npm run check:public-env -- --lang es secret API_TOKEN        # prints API_TOKEN=exam**** (masked)
```

It exits 4 when a secret name or value appears in a `VITE_` variable or in any
file under `dist/` (or `--dist DIR`). Output holds names and paths only, never
values. Exit codes: 0 ok, 2 bad input, 3 missing file/secret/build output,
4 leak or denied vault path (one `audit event=secret-denied path=<path>` line).

## Gates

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
```

Mutation boundary: `npm run mutation` mutates `src/core/**`, `src/adapters/**`,
`src/mount.ts` and `src/publicEnvCli.ts`; its tests are `tests/unit` and
`tests/component` together (`vitest.mutation.config.ts`), with a 100 % score
threshold. E2e coverage is 100 % lines/branches/functions/statements over
`src/**/*.ts` (including `src/composition.ts`, `src/index.ts` and
`src/publicEnvComposition.ts`); e2e mutation is not run.

Scenario IDs in test titles: `UC-VITE-01`/`-N1`, `UC-VITE-I18N-01`/`-N1`,
`UC-VITE-CONTENT-01`/`-N1`, `UC-VITE-SECRETS-01`/`-N1`.

`npm run mutation` runs `scripts/mutation.mjs`: Stryker mutates a disposable
copy of the project under the OS temp directory, so nothing is left in the project.
The e2e build/preview smoke builds into its own temp directory and previews on an
OS-assigned free port; port 4318 is only for the manual and CI preview.

Pinned: Vite `8.4.3`, TypeScript `7.0.2`, Vitest `5.1.2`, Stryker `10.1.1`.
Node: tested only with `26.15.0` (`.nvmrc`, used by CI). `engines` states the
minimum this template relies on, untested: `^22.18.0 || ^24.0.0 || >=26.0.0`:
the Node-side check runs a `.ts` file with no flag, and type stripping is enabled
by default since Node v23.6.0 / v22.18.0
([Node.js TypeScript docs, history](https://nodejs.org/api/typescript.html#modules-typescript));
Vitest `5.1.2` declares `^22.12.0 || ^24.0.0 || >=26.0.0`, which excludes 23.x and 25.x. `vite.config.ts` sets
`build.rolldownOptions.output.codeSplitting.groups` and the `oxc` transform options.

## Accessibility and design

Dark OLED tokens (`src/style.css`): background `#0F172A`, text `#F8FAFC`,
panel `#1E293B`, accent `#22C55E`; text contrast ≥ 4.5:1; visible focus ring;
`prefers-reduced-motion` removes transitions. Headings h1 → h2, labelled search,
`aria-expanded` toggles, a `role="status"` live region.

Language switching follows the ui-ux-pro-max guidance (skill database search,
see below): a native `<select>` with a visible "Language" label, language names
written in their own language ("English", "Español", each option with its `lang`),
no flag icons, `<html lang>` and the page title updated on every switch, and
counts formatted with `Intl.NumberFormat` for the selected language
(ui-ux-pro-max `ux` domain, Content → "Number Formatting" / "Date Formatting":
use locale-aware formats).

## Front-skill wiring

See `docs-reference/front-skill.md` for `uipro init --ai opencode` and the
documented vendored fallback for offline use (`UC-UX-01`).
