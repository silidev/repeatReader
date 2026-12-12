# AGENTS.md — repeatReader

## Project Overview
- Source: `L:\Dropbox\Prog\antigravity\repeatReader`
- Offloaded on `D:\` (Regel 32, zero junctions/large folders inside Dropbox):
  - Git repo: `D:\helge\git-repos\repeatReader.git` (linked via `.git` `gitdir:` file without BOM)
  - Build/runtime workspace: `D:\helge\Prog\JS\repeatReader` (`node_modules/` and `dist/` live there; `src/`, `tests/`, `public/` are NTFS junctions on `D:\` pointing to `L:\...`)
  - `scripts/run-on-d.ps1` syncs root config files to `D:\` and runs `vite` / `vitest` / `tsc` there.
- Stack: TypeScript, Vite (`base: './'`), `vite-plugin-pwa`, Vitest, `fake-indexeddb`.
- Purpose: Mobile-first PWA that stores texts in IndexedDB and loops one sentence at a time via Web Speech API (`speechSynthesis`) until the user advances.

## Commands
- `npm run dev` — start Vite dev server
- `npm run typecheck` — `tsc --noEmit`
- `npm test` — `vitest run`
- `npm run build` — typecheck + production bundle + PWA manifest/service worker in `dist/`

## Architecture & Quirks
- `src/db.ts`: IndexedDB `repeatReaderDB` (v1) with stores `documents` (`keyPath: 'id'`, index `updatedAt`) and `settings` (`keyPath: 'key'`).
- `src/speechAdapter.ts`: Clamps `rate` to `[0.1, 2.0]` and uses an incrementing utterance token so stale `onend`/`onerror` callbacks from `speechSynthesis.cancel()` are ignored.
- `src/repeatController.ts`: Pure state machine for repeat looping, pause timer (`0–3000 ms`), rate/voice live-restart, and Wake Lock lifecycle.
- `vite.config.ts`: Uses `base: './'` so the built PWA works from subpaths (e.g. GitHub Pages).
- UI rules: Never use `window.confirm` (use `src/ui/modal.ts`). Keep all `src/` modules under 5 KB and free of `any`.
