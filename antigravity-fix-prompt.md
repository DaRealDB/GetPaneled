### Context & Error

When installing and launching the packaged Windows desktop app (`getpaneled`), the Electron main process crashes on startup with the following uncaught ESM resolution error:

```text
Error [ERR_MODULE_NOT_FOUND]: Cannot find module '...\resources\app\vault.mjs' imported from ...\resources\app\main.mjs
```

### Goal

Diagnose why `vault.mjs` is missing from the packaged `resources\app\` directory, fix the build/packaging configuration so that `vault.mjs` is properly bundled or included in the final release, and verify the unpacked build launches without errors.

### Instructions

1. **Inspect Project Structure & Configs:**
   * Locate `main.mjs` and `vault.mjs` in the codebase and check the exact import statement in `main.mjs`.
   * Inspect `package.json`, `.gitignore`, and any bundler/packager configuration files (`electron.vite.config.*`, `vite.config.*`, `esbuild.*`, `webpack.*`, `electron-builder.*`, or `forge.config.*`).
2. **Identify the Root Cause:**
   * Determine whether `vault.mjs` is being skipped/externalized by the bundler, excluded by packager `files` / `asar` rules, ignored via `.gitignore`, or misreferenced due to a path/casing mismatch.
3. **Implement the Fix:**
   * Update the bundler config so `vault.mjs` is either bundled cleanly into `main.mjs` or emitted alongside `main.mjs` at the expected relative path, **and/or** update the packager's `files` inclusion rules so `vault.mjs` is guaranteed to be copied into `resources/app/`.
   * Ensure the import path in `main.mjs` uses a valid relative path with exact filename casing.
4. **Verify the Fix:**
   * Run the production build and generate an unpacked directory build (e.g., `electron-builder --dir` or equivalent).
   * Confirm that `vault.mjs` exists in the packaged output directory (or is bundled into `main.mjs`) and that the compiled executable runs cleanly without `ERR_MODULE_NOT_FOUND`.

### Constraints

* Do not break existing dev-mode (`npm run dev` / `electron .`) behavior.
* Summarize the root cause and exact configuration changes made once verified.