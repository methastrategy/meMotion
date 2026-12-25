# meAnima Studio (`meMotion`) — Project Engineering Rules

Inherits `../AGENTS.md`. Scope: `meMotion` repo (`src/` + `src-tauri/`), branded as **meAnima Studio**.

## 1. Live-First Preview & Iteration (Same Workflow as `meIDE`)
- **Open live native window (HMR):** `npm run dev:live` (launches Tauri desktop window backed by Vite HMR on `http://localhost:5187`, compiling Cargo into `C:\.cargo-target` to preserve `D:` free space).
- **Quick browser-only preview:** `npm run dev` (`http://localhost:5187`).
- **Optional local `meGen` bridge:** run `studio_server.py` (`127.0.0.1:4173`) alongside `dev:live` to test live SSE hot-reload, Thai TTS, and MP4 export.
- **No premature builds or public releases:** Do **not** run `npm run desktop:build`, push `web-v*` tags, push to `origin/main` (triggering Vercel deploy on `meanima.vercel.app`), or update `meApps/catalog/web-artifacts.lock.json` until the user explicitly confirms they are satisfied and asks to **freeze / build / publish**.

## 2. Fast Verification During Iteration
- Typecheck: `npm run typecheck`
- Unit tests: `npx vitest run src/types/project.test.ts packages/studio-shell/tests/studio-shell.test.ts`
- Rust check (only when `src-tauri/` changes): `$env:CARGO_TARGET_DIR='C:\.cargo-target'; cargo check --manifest-path src-tauri/Cargo.toml`

## 3. Freeze & Public Release Checklist (Only on Explicit Request)
1. Confirm versions match across `package.json`, `src-tauri/tauri.conf.json`, and `src-tauri/Cargo.toml`.
2. Run `npm run typecheck`, `npx vitest run src/types/project.test.ts packages/studio-shell/tests/studio-shell.test.ts`, and `npm run build`.
3. Commit & push `main` (updates `https://meanima.vercel.app`).
4. Tag `web-vX.Y.Z-meapps.1` -> GitHub Actions builds `mecraft-memotion-web.zip` -> bump `meApps/catalog/web-artifacts.lock.json` (updates `https://meapps.vercel.app/memotion/`).
5. Windows installer (optional): `npm run desktop:build -- --bundles nsis` (with `CARGO_TARGET_DIR='C:\.cargo-target'`).

## 4. Safety & Modular Boundaries
- Keep `src/index.ts` as a thin `StudioShell` wiring entry; keep engine (`src/engine/`), bridge (`src/bridge/`), types (`src/types/`), and UI (`src/ui/`) separated.
- Keep `src-tauri/tauri.conf.json` CSP loopback allowlist restricted to `http://127.0.0.1:4173` and `http://localhost:4173`.
