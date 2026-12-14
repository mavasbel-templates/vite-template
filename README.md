# Vite Template

Gated Vite 8 starter: TypeScript, Oxc transforms, Rolldown code-splitting groups,
jsdom tests at 100% v8 coverage, build + preview smoke.

## Quickstart

```sh
npm ci
npm run dev
```

## Gates

```sh
npm run typecheck
npm run lint
npm test
npm run mutation  # Stryker, 100% break threshold          # vitest, jsdom, 100% line/branch/functions/statements
npx vitest run tests/core.test.ts
npx vitest run tests/mount.test.ts
npm run build
npm run preview   # serves dist/ on http://localhost:4173
bash scripts/check_secrets.sh
```

Pinned: Vite `8.4.2`, TypeScript `7.0.2`, Vitest `5.1.2`, Node `>=22`.
`vite.config.ts` sets `build.rolldownOptions.output.codeSplitting.groups` and the
`oxc` transform options.

## Front-skill wiring

See `docs-reference/front-skill.md` for `uipro init --ai opencode` and the
documented vendored fallback for offline use (`UC-UX-01`).

## Layout

- `src/core.ts` — `vite-core` pure logic (`UC-VITE-01` / `UC-VITE-N1`)
- `src/mount.ts` — DOM adapter (accessible heading order, labelled search, focus ring)
- `src/index.ts` — `vite-composition` mount point
- `vite.config.ts` — build + test config (`vite-config`)
- `index.html`, `tsconfig.app.json` — entry document + app TS config
- `tests/` — jsdom suite (`core`, `mount`, entry guards)
