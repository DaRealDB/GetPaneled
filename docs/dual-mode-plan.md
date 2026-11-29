# Dual mode (Standard / AI-Enhanced): audit and plan

Phase 0 of `GetPaneled_Dual_Mode_No_API_Key_and_BYOK_Implementation.md`. Audited November 30, 2026, against commit `34ac466`.

## Architecture (as built)

| Layer | What it is |
|---|---|
| App | Next.js 15 App Router, server actions as the API, React 19, Tailwind v4 |
| Desktop shell | **Electron 45**. `desktop/main.mjs` (main process) starts bundled Postgres and runs the Next standalone server in a `utilityProcess`. The window loads `http://127.0.0.1:<port>`, protected by a per-launch secret cookie |
| Data | Postgres via Prisma 6 (bundled `embedded-postgres` on desktop, Docker in dev) |
| Auth | Desktop: one implicit local user. Web: email/password, hashed DB sessions |
| Files | Local disk under `UPLOAD_DIR` (app-data folder on desktop) |
| AI | `src/lib/ai/provider.ts`: `AIProvider.generateJson({system, prompt, schema})`. Two adapters: Anthropic API (SDK) and Claude Code CLI (spawns `claude -p`) |

## Where AI is called today

| Call site | Trigger | What is sent |
|---|---|---|
| `manuscript/pipeline.ts` `processManuscript` | Automatically after every upload | **All** manuscript chunks |
| `presentation/pipeline.ts` `processPresentation` | Automatically after submitting a presentation | Slides, transcript, profile, relevant passages |
| `defense/engine.ts` `advance` | Starting a session, and every answer | Profile, retrieved passages, transcript, answer |
| `defense/engine.ts` `assist` | Clarify/Hint buttons | Question plus cited passages |
| `settings/ai-actions.ts` `testAI` | Test button | "Say OK" |

## Gap analysis against the spec

| Spec requirement | Today | Gap |
|---|---|---|
| Works with no key (Standard Mode) | **Nothing works without AI.** Upload immediately runs AI analysis; sessions can't start without AI | The whole Standard path is missing |
| Never call AI in Standard | No mode concept | Need a single gate in `getAI()` keyed to the active mode, plus a session-level snapshot |
| Text extraction without AI | Already deterministic (unpdf, mammoth, jszip for PPTX) | Reuse as-is |
| Editable research profile | Exists (AI-filled, user-editable, confirm step) | Needs a deterministic "suggest from headings" fill, manual entry, save-incomplete, 2 new fields (sampling, ethics) |
| Versioned question bank | None. Every question is AI-generated | New data file + loader + validation tests |
| Deterministic selection, panelist strategies, follow-up trees | None | New pure engine (`lib/standard/`), fully unit-testable |
| Self-assessment and peer/adviser review | None | New per-question checklist UI; reviewer on the same device (see decisions) |
| Report shows evaluation source | One AI score per session | Add `mode` and `evaluationSource` to sessions, turns and reports; `Not assessed` states; completion and coverage metrics |
| Secure key storage | **Plain JSON file** (`settings.json`) | Move to Electron `safeStorage` (DPAPI, Keychain or libsecret) in the main process; key passed to the server over IPC, kept in memory only |
| Provider adapters | Anthropic API and Claude Code CLI | Spec: only implemented and tested providers. **No API key on this machine to test any provider end-to-end** |
| Cost disclosure before requests | Settings text only | Confirmation before the first AI request per session/upload, naming provider and model |
| Don't auto-send manuscripts when AI is on | Upload always sends everything | Make AI analysis an explicit "Analyze with AI" action |
| Mode indicator and switching | None | Header badge and Settings → Usage mode |
| AI usage log | None | `AIUsageEvent` (provider, model, task, status, latency, tokens if reported) |
| Offline | Desktop server is local; only AI needs a network | Standard is offline by design. Show a clear AI-unreachable message and offer to switch for new sessions |

## What must keep working

The upload pipeline, profile editing and confirmation, the AI defense room, readiness reports and trend, Weakness Hunter,
Presentation Studio, deletion, desktop packaging, and the web mode.

## Risks

1. **Question-bank quality decides whether Standard Mode is useful.** It needs a real authored bank (roughly 200
   questions with expected answer elements, follow-ups, difficulty and role), not filler.
2. **Report comparability:** Standard self-assessed scores and AI scores must never share a trend line unlabeled.
3. **safeStorage on Linux** falls back to plain text when no keyring is installed. Detect this and refuse to save, or warn.
4. **Testing:** acceptance requires tested providers. Without a key, only mocked tests are possible for the API adapter.
5. **Claude Code option:** the audit already flagged the policy risk of driving a personal subscription from a
   distributed app.

## Phased plan (each phase ships green tests and a working app)

1. **Mode foundation:** `mode` preference (desktop settings / user row), `mode` snapshot on `DefenseSession`,
   `ReadinessReport` and `Presentation`; `getAI()` refuses in Standard; header badge; first-run choice; existing installs
   with AI configured migrate to AI-Enhanced, others to Standard. Upload no longer auto-runs AI.
2. **Standard question engine:** `src/lib/standard/question-bank.json` (versioned), schema-validated loader, deterministic
   seeded selection by research type, topic, difficulty, role and weak areas, no repeats, a "why this question" label,
   follow-up decision trees.
3. **Standard sessions and reports:** the Standard defense room (answer, "I don't know", hint, skip, self-assessment
   checklist, optional reviewer pass), completion and coverage metrics, `Not assessed`, source labels on every score, and a
   test proving no AI call happens.
4. **BYOK security:** safeStorage key vault in the main process with IPC to the server, remove-key, masked status, model
   selector, redacted errors, cost disclosure, `AIUsageEvent`.
5. **AI-Enhanced polish:** the explicit "Analyze with AI" action, provenance on AI output, an AI-unreachable path offering
   Standard.
6. **Regression and release:** acceptance checklist, desktop build, docs, privacy-notice update.

## Decisions (November 30, 2026)

- Human review: **same computer** (reviewer step after a session, name recorded, scores kept separate).
- Providers: **Anthropic only** (plus Claude Code, kept at the owner's request).

## Status against the acceptance criteria

| Criterion | Status | Evidence |
|---|---|---|
| New user can choose Standard without a key | Done | First-run chooser; e2e browser run |
| Create project, upload, extract without AI | Done | e2e run: PDF → heading-based profile |
| Review and edit profile; research type | Done | Profile editor with research-type selector |
| Metadata-based question selection, no repeats, reasons | Done | `test/standard.test.ts` |
| Difficulty and strictness independent | Done | Probe budget, hints, timer and "organized answer" element by strictness; difficulty filters the bank |
| Follow-up decision trees | Done | Probes for unticked elements; "I don't know" → explanation → retry; tested |
| Complete a text session; self-assess; reviewer | Done | e2e run incl. reviewer page |
| Reports separate practice metrics, self, reviewer, Not assessed | Done | Standard report |
| No AI request in Standard | Done | `getAI` gate test; e2e run logged **0** AI requests |
| Key in OS secure storage, absent from settings, HTML, logs | Done on Windows | Desktop run: `api-key.bin` encrypted, `settings.json` clean, key not in page HTML; validate and remove worked |
| Provider and model shown; cost disclosure | Done | Header badge, setup banner, upload checkbox, confirm on re-analysis |
| AI questions grounded; AI evaluations labeled | Done | Existing pipeline; real-AI e2e tests pass; reports labeled with provider/model |
| No silent fallback | Done | AI failure keeps the local draft and says so; no provider or model switching |
| Switching keeps data; old sessions keep their mode | Done | `mode` snapshot on sessions, reports, presentations |
| Remove key without deleting projects | Done | Remove key; drops back to Standard if needed |
| Packaging and secure storage on every OS | **Windows only** | macOS and Linux not run |
| Offline | Standard is local by design; not tested with the network disconnected | |
