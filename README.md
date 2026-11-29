# GetPaneled

## Download

| Windows | Mac (Apple Silicon) | Linux |
|---|---|---|
| [**Download for Windows**](https://github.com/DaRealDB/GetPaneled/releases/latest/download/GetPaneled-Setup.exe) | [**Download for Mac**](https://github.com/DaRealDB/GetPaneled/releases/latest/download/GetPaneled-mac-arm64.dmg) | [**Download for Linux**](https://github.com/DaRealDB/GetPaneled/releases/latest/download/GetPaneled-linux-x64.AppImage) |

These links always fetch the newest release. The installers aren't code-signed:
- **Windows:** if you see "Windows protected your PC", click **More info → Run anyway**.
- **Mac:** if macOS won't open it, go to **System Settings → Privacy & Security → Open Anyway**.

All versions and checksums are on the [Releases page](https://github.com/DaRealDB/GetPaneled/releases).

AI-powered research defense practice. Product spec: `GetPaneled_Product_Blueprint_and_Claude_Code_Prompt.md`.

Legal: in-app [Privacy notice](src/app/privacy/page.tsx) and [Terms of use](src/app/terms/page.tsx) (`/privacy`, `/terms`),
[third-party notices](THIRD_PARTY_NOTICES.md), and the [compliance audit](docs/compliance-audit.md) with its open items.
Keep the privacy page in step with the code whenever data handling changes. Licensed under the [MIT License](LICENSE).

## Quick start (Windows)

Double-click **`start.cmd`**, or run it from a terminal. It installs dependencies, creates `.env`, starts Docker
Desktop and Postgres, applies migrations, launches the app and opens http://localhost:3000.

```powershell
.\start.cmd              # dev server (hot reload)
.\start.cmd -Prod        # production build + server
.\start.cmd -Port 3001   # another port
.\start.cmd -NoBrowser   # don't open the browser
.\start.cmd -Stop        # stop the database container
```

Requires Node 22+, Docker Desktop, and (for AI features) Claude Code signed in on this machine. pnpm is enabled
automatically if missing.

## Usage modes (Standard / AI-Enhanced)

Every user picks a mode on first run and can switch in Settings. Projects and sessions are shared; each session, report and
presentation records the mode it ran in.

- **Standard Mode (no API key, nothing sent anywhere):** section-heading draft profile (`src/lib/standard/draft-profile.ts`),
  a versioned question bank (`bank.ts`, 90 questions × 14 topics × 6 research types), a deterministic seeded engine
  (`engine.ts`: role-based panelists, independent difficulty and strictness, follow-up probes for unticked checklist
  items, “I don't know” → explanation + one retry, skip), self-assessment and same-computer reviewer scoring (`score.ts`),
  and a practice report that never mixes with AI scores.
- **AI-Enhanced Mode (bring your own Anthropic key, or Claude Code):** the original AI pipeline. Content is sent only when
  the user starts an AI action. `getAI({ mode, task })` in `src/lib/ai/provider.ts` is the only way to reach a provider:
  it throws `StandardModeError` for any other mode and logs every request to `AIUsageEvent` (no content, no keys).
- **Key storage (desktop):** `desktop/vault.mjs` encrypts the key with Electron `safeStorage` in the main process. The
  server asks for it over the utility-process message port (`src/lib/ai/vault.ts`) and keeps it only in memory. Keys left
  in plaintext by 0.1.0 are migrated on startup.

Spec and audit: `GetPaneled_Dual_Mode_No_API_Key_and_BYOK_Implementation.md`, `docs/dual-mode-plan.md`.

## Desktop app (installer)

The app also ships as a desktop app: one person per install, no login, its own bundled Postgres, and AI set up in
**Settings** (an Anthropic API key, or Claude Code if it's installed). Data lives in the user's app-data folder
(`%APPDATA%\GetPaneled` on Windows).

| Path | Purpose |
|---|---|
| `desktop/main.mjs` | Electron shell: starts bundled Postgres on a free port, applies migrations, runs the Next.js server on `127.0.0.1`, opens the window |
| `desktop/migrate.mjs` | Applies `prisma/migrations` once each (no Prisma CLI shipped) |
| `desktop/build-server.mjs` | Builds the Next.js standalone server in a staging copy with a flat `node_modules` |
| `desktop/after-pack.cjs` | Copies that server into the package (electron-builder strips `node_modules` from extra resources) |
| `.github/workflows/release.yml` | Builds Windows, Mac (Apple Silicon) and Linux installers and attaches them to a GitHub Release |

Build the Windows installer locally (needs Node 22+ and pnpm):

```powershell
cd desktop
npm ci
npm run dist          # → desktop/dist/GetPaneled-Setup-<version>.exe
npm start             # or run the app without packaging (after build:server)
```

**Publish a release:** push the repo to GitHub, then `git tag v0.1.0 && git push origin v0.1.0`. The workflow builds all
three installers and creates the release. Users download from the repo's **Releases** page.

Installers are unsigned on purpose (no certificate costs). Windows shows "Windows protected your PC" (More info → Run
anyway); macOS needs System Settings → Privacy & Security → Open Anyway. Live dictation is turned off in the desktop app
(Electron has no speech service); recording, typed transcripts and read-aloud still work.

How desktop mode stays private: the server only listens on `127.0.0.1`, and every request must carry a per-launch secret
cookie that only the app window has, so other programs and web pages can't read the data.

## Manual setup

```bash
pnpm install
cp .env.example .env
pnpm db:up            # Postgres on localhost:5433
pnpm db:migrate       # apply migrations
pnpm dev              # http://localhost:3000
```

Checks: `pnpm test` (needs the DB running), `pnpm typecheck`, `pnpm lint`, `pnpm build`.

## Architecture

One Next.js (App Router) app; server actions and route handlers are the API.

| Path | Purpose |
|---|---|
| `src/lib/auth.ts` | Email/password (bcrypt), hashed DB session tokens in an httpOnly cookie |
| `src/lib/authz.ts` | `requireOwnedProject` / `requireOwnedManuscript`: every project/file access goes through these |
| `src/lib/storage.ts` | Private file storage under `UPLOAD_DIR` (never in `public/`) |
| `src/lib/upload-rules.ts` | Extension, size and magic-byte validation |
| `src/lib/ai/provider.ts` | `AIProvider` adapter. Uploaded text goes only in `prompt`, never in `system` |
| `app/api/manuscripts/[id]/file` | Owner-only download |

## AI providers

| Provider | Status | Notes |
|---|---|---|
| `claude-cli` (default) | Implemented | Runs `claude -p` headless on your Claude subscription. Set `CLAUDE_CLI_MODEL=opus` (Fable needs usage credits on some plans). Local, single-user use only, so not for a hosted multi-user deployment. |
| `anthropic` | Implemented | Set `AI_PROVIDER=anthropic` and `ANTHROPIC_API_KEY`. Uses the official SDK (streamed structured output, server-side refusal fallback). Default model `claude-opus-5-5`; override with `ANTHROPIC_MODEL` (e.g. `claude-sonnet-5-5` or `claude-haiku-5-5` to cut cost). Required for a hosted, multi-user deployment. |
| Google Gemini (free tier) | Suggested | Free API quota, good for experiments; check its data-use terms for manuscripts. |
| Ollama (local) | Suggested | Fully free and offline, so manuscripts never leave the machine; quality depends on your hardware/model. |

## Manuscript pipeline (`src/lib/manuscript/`)

Upload → `extract.ts` (PDF per page via unpdf, DOCX headings via mammoth) → `chunk.ts` (chunks that keep page + heading)
→ `pipeline.ts` (Claude builds the research profile and cites chunk labels like `C12`) → `keepKnownSources` drops any
citation that doesn't exist, and a "stated" claim left with no valid citation is downgraded to "inferred". `search.ts` is
Postgres full-text retrieval for the defense panel.

Real-AI end-to-end test (opt-in): `RUN_AI_E2E=1 SAMPLE_PDF=path/to/thesis.pdf pnpm vitest run test/pipeline.e2e.test.ts`

## Status

- Phase 1 done: accounts, projects, private upload, deletion, audit log.
- Phase 2 done: extraction, chunking, AI research profile with citations, potential-issue detector, likely questions,
  user correction + confirmation, evidence search.
- Phase 3 done: defense setup (panel, difficulty and strictness set separately, question count, feedback mode, hints,
  soft timer, self-reported confidence), the defense room, grounded questions with citations, adaptive follow-ups,
  clarify/hint, a 7-dimension rubric (versioned), pause/resume, end early, session history, delete session.
- Phase 4 done: readiness report (weighted 0–100 score, bands, confidence vs readiness, dimension breakdown, practice
  plan, struggled/conflicting answers, sections to review, unpracticed likely questions, trend across sessions, delta
  vs previous), Weakness Hunter drill, scores in session history.
- Phase 5 done: Presentation Studio (PPTX/PDF slides, in-browser audio recording with live transcription, audio upload,
  typed transcript), slide-to-manuscript consistency check, section-by-section review, delivery observations
  (pace, fillers, repetition, timing), consented audio replay + deletion, presentation-aware panel questions,
  presentation score in readiness, read-aloud questions and spoken answers in the defense room.
- Phase 6 done: Anthropic API provider option, rate limiting (login/signup per IP and email; AI calls and uploads per
  user), stuck-job recovery (interrupted analyses can be retried after 15 min), account settings (log out everywhere,
  delete account with all files), error and 404 pages, security headers, expired-session pruning, authz audit of
  every server action and file route.
- Desktop app: Electron installer with bundled Postgres, in-app AI setup, GitHub Releases workflow.

## Before deploying for other users

These are deliberate local-first shortcuts (search the code for `shortcut:`):

1. **AI**: switch to `AI_PROVIDER=anthropic`. The CLI provider uses your personal subscription and only works on this machine.
2. **File storage** (`src/lib/storage.ts`): local disk → private object storage (S3/R2/GCS) with signed URLs.
3. **Rate limits** (`src/lib/rate-limit.ts`): in-memory per process → Redis or Postgres when running more than one instance.
4. **Background jobs**: in-process via `after()` → a queue (e.g. pg-boss) for reliability under load.
5. Serve over HTTPS (cookies are `secure` in production; HSTS is set), set a strong Postgres password, and back up the database.
6. Speech-to-text for uploaded audio needs a server-side STT service if you want it.

## Presentation and voice (`src/lib/presentation/`, `src/components/speech.tsx`)

- Speech uses browser-native APIs: no service or key. **Speech recognition in Chrome/Edge sends audio to Google/
  Microsoft**; the UI says so, and the transcript is editable before submitting. Text-to-speech is local.
- Uploaded audio files are stored (with explicit consent) for replay but **not transcribed**; the student pastes a
  transcript. A server-side speech-to-text adapter would remove this limit.
- `delivery.ts` (pure, tested) computes pace, fillers, repeated phrases and timing from the transcript. Pauses and
  volume aren't measured. Video is not recorded.

Real-AI test: `RUN_AI_E2E=1 SAMPLE_PDF=thesis.pdf SAMPLE_PPTX=deck.pptx pnpm vitest run test/presentation.e2e.test.ts`

## Readiness (`src/lib/readiness/`)

`score.ts` is pure and versioned (`SCORING_VERSION`). Each readiness dimension is the mean of specific rubric dimensions
over the relevant question categories, rescaled 1–5 → 0–100. Weights follow spec §4.1. Unassessed dimensions
(presentation, until Phase 5) are excluded and the rest renormalized, never counted as zero. `plan.ts` builds the
practice plan only from observed answers and cited sections. Reports store their weights and rubric/scoring versions,
and are built when a session completes (missing ones are backfilled when a report is opened).

## Defense engine (`src/lib/defense/`)

`engine.ts` `advance()` makes one AI call per answer: it evaluates the answer and proposes the next question.
`rules.ts` (pure, tested) enforces what the model can't override: panel membership, follow-up budget
(1, or 2 at strictness ≥ 4), question count, and real citations only. Answers are saved before the AI runs, so a
failure never loses one. The room offers Retry.

Real-AI test: `RUN_AI_E2E=1 SAMPLE_PDF=path/to/thesis.pdf pnpm vitest run test/defense.e2e.test.ts`
