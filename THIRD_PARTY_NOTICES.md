# Third-party notices

GetPaneled includes or depends on the open-source components below. Each remains under its own license; the full
license text ships inside each package (in `node_modules/<package>/LICENSE*` in the source tree and in the installed app).
This list covers what the app and desktop installer ship. Build-only tools aren't listed.

## Web application (shipped in every build)

| Component | License |
|---|---|
| Next.js, React, React DOM | MIT |
| Prisma Client and query engine | Apache-2.0 |
| Anthropic TypeScript SDK (`@anthropic-ai/sdk`) | Apache-2.0 |
| zod | MIT |
| unpdf (bundles Mozilla PDF.js) | MIT (PDF.js: Apache-2.0) |
| mammoth | BSD-2-Clause |
| JSZip | MIT (dual-licensed MIT or GPL-3.0-or-later; used under MIT) |
| pako | MIT AND Zlib |
| bcryptjs | BSD-3-Clause |
| caniuse-lite (browser data used by Next.js) | CC-BY-4.0 |
| Geist and Geist Mono fonts (Vercel) | SIL Open Font License 1.1 |
| Fraunces font (Undercase Type) | SIL Open Font License 1.1 |

Fonts are embedded at build time through `next/font` and served by the app itself. No font requests go to Google at runtime.

## Desktop app (installer only)

| Component | License | Notes |
|---|---|---|
| Electron (includes Chromium, Node.js, V8, FFmpeg) | MIT, plus the licenses in `LICENSES.chromium.html` | Shipped in the install folder by electron-builder |
| embedded-postgres and `@embedded-postgres/*` | MIT | Wrapper that runs PostgreSQL |
| PostgreSQL 16 | PostgreSQL License (permissive) | Binaries in `@embedded-postgres/<platform>/native` |
| node-postgres (`pg`) | MIT | |

The PostgreSQL binaries for Windows also ship these dynamically linked libraries, unmodified:

| Library | License |
|---|---|
| ICU 67 (`icu*.dll`) | ICU / Unicode license (permissive) |
| OpenSSL (`libcrypto`, `libssl`) | Apache-2.0 |
| libcurl | curl license (MIT-style) |
| libxml2, libxslt | MIT |
| zstd, lz4 | BSD |
| libiconv, libintl (gettext) | LGPL-2.1-or-later |
| libwinpthread (MinGW-w64) | MIT-style (see the MinGW-w64 project) |

**LGPL libraries** (libiconv, libintl) are used as separate, unmodified DLLs, which you may replace with your own builds.
Their source code is available from the GNU project (https://www.gnu.org/software/libiconv/ and
https://www.gnu.org/software/gettext/). The other platforms' PostgreSQL builds bundle different library sets; check
`node_modules/@embedded-postgres/<platform>/native` before releasing.

The image library `sharp` (which bundles LGPL-3.0 libvips) is deliberately excluded from the desktop server build. The
app doesn't use Next.js image optimization.

## Trademarks

“Claude” and “Anthropic” are trademarks of Anthropic, PBC, and are used only to name the AI service GetPaneled connects
to. GetPaneled is not affiliated with or endorsed by Anthropic. Other names belong to their owners.
