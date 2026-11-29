# Legal, privacy and compliance audit

**Date:** November 30, 2026 · **Scope:** the whole repository (web app, desktop app, release workflow) at the first commit.

This is a software compliance review, not legal advice. It identifies risks, records what was changed, and lists the
items that need a decision by the owner or review by a qualified lawyer. It does not certify that GetPaneled complies with
any law.

## 1. What the application is

| Question | Finding |
|---|---|
| Business model | Free. No payments, subscriptions, ads, trials or in-app purchases. |
| Audience | Students preparing research defenses: senior high school, college, graduate. **Some users may be minors (about 16–17).** |
| Where it operates | Distributed worldwide through GitHub Releases. The owner appears to be based in the Philippines, so the Philippine Data Privacy Act of 2012 (RA 10173) is the most likely home law. GDPR or US state laws may apply to users in those places, or to anyone who hosts the web version. |
| Deployment modes | **Desktop app:** one local user, data on the user's computer, the developer receives nothing. **Web version:** an operator hosts it for many users and is the controller of their data. |
| Personal data | Manuscripts, which may contain research participants' personal and sometimes sensitive data; slide text; voice recordings (optional, with consent); transcripts; typed answers; scores; self-rated confidence. Web only: email, bcrypt password hash, hashed session tokens. IP address is used in memory for rate limiting and never stored. Action log with event types only. |
| Third parties | Anthropic (Claude API or the user's Claude Code account). Browser speech services (Google or Microsoft) when live dictation is used in Chrome or Edge, web only. GitHub (distribution). No analytics, ads, email, payments or auth providers. |
| Marketing and communications | None. |
| Existing legal documents (before this audit) | None: no privacy notice, terms, license or third-party notices. |

## 2. Privacy notice: added

`src/app/privacy/page.tsx` (in-app at `/privacy`, linked from the footer, sign-up, and Settings). It was written from the
code, and each claim was checked against it:

- What's stored, where, retention ("until you delete it"), deletion paths, and the action-log behavior after account deletion.
- **It says plainly that files and the database are not encrypted by GetPaneled**, and that the desktop API key is stored
  in a plain settings file. It makes no security claim the code doesn't back up.
- Exactly what goes to Anthropic (text only; audio and original files are not sent) and when.
- The browser speech service disclosure, cookies (two strictly necessary ones), children, rights, international transfer,
  and a section telling web operators to publish their own notice.

## 3. Terms of use: added

`src/app/terms/page.tsx`. Covers: practice tool with no outcome guarantee, eligibility, user content ownership, academic
integrity, Anthropic's terms and billing, acceptable use, open-source components, unsigned installers, "as is" with
liability limited only to the extent the law allows, and a carve-out for non-waivable consumer rights.
**Governing law and dispute resolution are deliberately left out** pending legal advice (see open items).

## 4. Payments, refunds, subscriptions

Not applicable: there is no payment functionality. The terms say the software is free. The one cost users can incur is
their own Anthropic usage. The Settings page previously claimed that analysis "usually costs cents". That claim is
unsupported for long manuscripts on the default model, so **it was removed** and replaced with "billed by Anthropic at
their published prices; cost depends on model and manuscript length".

## 5. Cookies and tracking

- Web: `gp_session` (httpOnly, SameSite=Lax, Secure in production, 14 days), strictly necessary.
- Desktop: `gp_desktop` (httpOnly, SameSite=Strict, random per launch), strictly necessary.
- No analytics, pixels, fingerprinting or third-party SDKs. Fonts are self-hosted by `next/font`, with no runtime Google
  requests. Next.js telemetry only affects developer CLI commands, not the running app.
- **No consent banner is needed or added.** Adding tracking later would require revisiting this.

## 6. Consent and data minimization

- Sign-up collects only email and password. There are no optional profile fields and no marketing consent.
- The sign-up form now links the terms and privacy notice. Accepting them is not treated as consent for anything beyond
  running the service.
- **Voice recordings:** stored only after an explicit, unticked-by-default consent checkbox, enforced on the server
  (`presentation-actions.ts` rejects audio without consent) and timestamped (`audioConsentAt`). Recordings can be deleted
  separately.
- The upload form warns users to remove participants' personal or confidential information before uploading.

## 7. Retention and deletion

| Path | Behavior | Gap |
|---|---|---|
| Delete manuscript, session, presentation, recording, project | DB rows and stored files removed | none found |
| Delete account (web) | Files first, then DB cascade. Action log rows keep `targetId`, `userId` set to null. | The log keeps the deleted user's internal ID on the `user.delete` row. That ID is pseudonymous; acceptable, but disclosed. |
| Expired sessions | Pruned per user at next login | Never pruned for users who never return. Low risk (hashed tokens). |
| Backups | The app makes none | Web operators must define backup retention. |
| Export | Manuscript download only | **No full data export (access/portability).** Open item for the web version. |
| Anthropic | Governed by Anthropic | Disclosed |
| Desktop uninstall | Keeps data (`deleteAppDataOnUninstall: false`) | Disclosed, with the folder path shown in Settings |

## 8. Third-party services

| Service | Data shared | Purpose | Notes |
|---|---|---|---|
| Anthropic API | Manuscript text, profile, slide text, transcripts, answers | Analysis, questions, feedback | Untrusted content goes only in the user turn, never the system prompt. Default model `claude-opus-5-5`. |
| Claude Code CLI (desktop option) | Same | Same | Runs with no tools, no settings, no file access. **Policy risk: see open items.** |
| Browser Web Speech (web only) | Microphone audio | Dictation | Disclosed in the UI and privacy notice. Disabled in desktop. |
| GitHub Releases | None from the app | Distribution | Installers are unsigned. SHA-256 checksums are now published with each release. |

No unnecessary integrations were found. The desktop server binds to `127.0.0.1` only and requires a per-launch secret
cookie, so other programs and websites (including DNS rebinding) can't read local data.

## 9. Consumer protection and transparency

- No reviews, testimonials, user counts or scarcity mechanics. The landing page's sample session is labeled
  "Sample · not a real session".
- **Softened two absolute claims** on the landing page: "Every question points to the section and page" became "Questions
  link to the manuscript section and page they draw on" (questions about missing content can't cite a page), and "never
  how fairly they judge you" became "Every answer is scored against the same rubric" (which is what the code does).
- Disclaimers already present: practice estimate, not a prediction; AI can be wrong; bands are not validated academic
  standards.
- **Business identity:** the only contact is public GitHub issues. See open items.

## 10. Accessibility (target WCAG 2.2 AA)

Fixed in this audit:

- **Primary button contrast:** white on the light-blue gradient was 2.5–3.7:1. It's now blue-600 to blue-700, at 5.2–6.7:1.
  The current step badge was fixed the same way.
- **Invisible keyboard focus:** custom option pickers (format presets, difficulty, strictness, questions, timer, feedback)
  and both file drop zones hid their inputs, so keyboard users saw no focus. They now show an outline on `:focus-visible`.

Verified OK: body and muted text contrast (muted on surface 7.9:1, placeholder 4.8:1, accent text 4.7:1); global
`:focus-visible` outline; labeled form fields; skip link; charts have table views and captions; status messages use
`role="status"` and `role="alert"`; reduced-motion support on the desktop loading screen.

Remaining:

- Panelist avatar initials (white on amber, pink or violet) are below 4.5:1. The full name is always shown next to them,
  and they carry a `title`, so this is low impact. Consider darker avatar colors.
- No screen-reader walkthrough (NVDA or VoiceOver) or full keyboard-only test of the defense room has been done. Do one
  before calling the app accessible.

## 11. Children and age

The audience includes senior high school students, some of whom are under 18. The terms and privacy notice say the app
isn't designed for children under 13 and that under-18s should use it with a parent's, guardian's or teacher's
permission. **This is not verified consent and is not presented as such.** No age data is collected. See open items.

## 12. Email and communications

Not applicable: GetPaneled sends no email (transactional or marketing). There is no password-reset email either; that
would be needed for a public web deployment and must then follow anti-spam rules for any non-transactional mail.

## 13. Intellectual property and licensing

- Dependency licenses were reviewed (see `THIRD_PARTY_NOTICES.md`, new). All are permissive (MIT, Apache-2.0, BSD,
  ISC, OFL, CC-BY-4.0), with two exceptions:
  - JSZip is dual MIT/GPL-3.0 and is used under MIT.
  - **sharp bundles LGPL-3.0 libvips.** The app doesn't use image optimization, so sharp is now **excluded from the
    desktop build** (`next.config.ts`).
- **The bundled PostgreSQL for Windows ships LGPL-2.1 DLLs** (libiconv, libintl) plus ICU, OpenSSL, curl and others. They
  are unmodified and dynamically linked. They're listed in the notices, with source links, and the notices file now ships
  inside the installer. The Mac and Linux library sets have not been inventoried yet.
- Fonts (Geist, Fraunces) are SIL OFL 1.1, which permits embedding. The app icon and panelist personas are original.
- "Claude" and "Anthropic" are used descriptively, with a non-affiliation statement in the notices.
- **No LICENSE file exists**, so by default the source is "all rights reserved" even in a public repository. The owner
  must choose (see open items).
- No trademark search has been done for the name "GetPaneled".

## Open items: owner decisions and legal review

| # | Item | Why it matters | Who |
|---|---|---|---|
| 1 | **Choose a license** (for example MIT, Apache-2.0, AGPL-3.0, or proprietary/source-available) | Without one, others can't legally reuse or contribute, and the terms page defers to it | Owner |
| 2 | **Private contact channel** for privacy and legal requests | Public issues are the only contact; privacy requests shouldn't need to be public | Owner |
| 3 | **Claude Code (subscription) option in a distributed app** | Anthropic's consumer terms may not allow third-party apps to drive a personal Claude subscription. The API key is already the recommended option; consider removing the CLI option from public builds | Owner + check Anthropic's terms |
| 4 | **Minors** | Data Privacy Act rules on minors' consent, and Anthropic's minimum-age rules for products used by minors | Lawyer |
| 5 | **Governing law and dispute resolution** in the terms | Left out on purpose rather than guessed | Lawyer |
| 6 | **Research participant data sent to a US AI provider** | Manuscripts may hold sensitive personal information. Cross-border transfer under the Data Privacy Act and research ethics approvals. The UI warns users to de-identify | Lawyer / institution |
| 7 | **Hosting the web version for others** | The operator becomes the controller: own privacy notice, possible NPC registration, data export, password reset, backups, breach-notification process, Anthropic data-processing terms | Operator + lawyer |
| 8 | Mac and Linux PostgreSQL library license inventory | Only Windows was inventoried | Developer, before the first release |
| 9 | Trademark search for "GetPaneled" | Avoid conflicts before promoting the name | Owner |
| 10 | Screen-reader and keyboard test; avatar contrast | Complete the WCAG 2.2 AA review | Developer |
| 11 | API key stored in plain text (desktop) | Disclosed. Could move to the OS keychain via Electron `safeStorage` | Developer (optional) |
