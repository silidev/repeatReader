# AGENTS.md — repeatReader

## Paths & Split-Layout (Rule 32)
- Source (edit only here): `L:\Dropbox\Prog\antigravity\repeatReader`
- Git dir: `D:\helge\git-repos\repeatReader.git` (linked via `.git` `gitdir:` file, must be UTF-8 **without BOM**).
- Build/runtime mirror: `D:\helge\Prog\repeatReader` (`node_modules/` and `dist/` live there; `scripts/run-on-d.ps1` mirrors source via `robocopy /MIR` excluding `.git`, `node_modules`, `dist`). Never edit in `D:\helge\Prog\repeatReader` or create junctions in `L:\Dropbox` or targeting `L:`.

## GitHub & Deployment
- Repo: `https://github.com/silidev/repeatReader`
- Live Pages URL: `https://silidev.github.io/repeatReader/` (deployed by `.github/workflows/deploy.yml` on push to `main`; `vite.config.ts` uses `base: './'`).
- `gh repo create --source=.` fails when `.git` is a `gitdir:` pointer file; add `origin` manually if recreating.

## Environment Quirks
- Passing `--key=val` or `--key val` through `scripts/run-on-d.ps1` (`ValueFromRemainingArguments`) mangles Vite CLI options in PowerShell; configure `server.host`/`server.port` in `vite.config.ts` instead.
- `vite-plugin-pwa` generates `manifest.webmanifest` and `sw.js` in `dist/` during `vite build`.
- `npm test` runs `vitest run` with `fake-indexeddb/auto` in `tests/db.test.ts` (no browser required).
- UI rules: no `window.confirm` (use `src/ui/modal.ts`), no `any`.
