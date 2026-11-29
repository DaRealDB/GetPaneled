// Builds the Next.js app as a standalone server and puts it (with static files and migrations) in desktop/server.
// The build runs in a staging copy with a flat ("hoisted") node_modules: pnpm's default symlinked layout doesn't
// survive being copied into an installer.
import { execSync } from "node:child_process";
import { cpSync, existsSync, mkdirSync, rmSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const desktop = path.dirname(fileURLToPath(import.meta.url));
const root = path.resolve(desktop, "..");
const stage = path.join(desktop, ".stage");
const out = path.join(desktop, "server");
const run = (cmd) => execSync(cmd, { cwd: stage, stdio: "inherit", env: { ...process.env, NEXT_OUTPUT: "standalone", NEXT_TELEMETRY_DISABLED: "1" } });

rmSync(stage, { recursive: true, force: true });
mkdirSync(stage);
for (const f of ["src", "prisma", "public", "package.json", "pnpm-lock.yaml", "next.config.ts", "tsconfig.json", "postcss.config.mjs", "next-env.d.ts"])
  if (existsSync(path.join(root, f))) cpSync(path.join(root, f), path.join(stage, f), { recursive: true });

run("pnpm install --frozen-lockfile --config.node-linker=hoisted");
run("pnpm exec prisma generate");
run("pnpm exec next build");

const standalone = path.join(stage, ".next", "standalone");
if (!existsSync(path.join(standalone, "server.js"))) throw new Error("Standalone build missing: .next/standalone/server.js");
rmSync(out, { recursive: true, force: true });
cpSync(standalone, out, { recursive: true, dereference: true });
cpSync(path.join(stage, ".next", "static"), path.join(out, ".next", "static"), { recursive: true });
if (existsSync(path.join(stage, "public"))) cpSync(path.join(stage, "public"), path.join(out, "public"), { recursive: true });
cpSync(path.join(stage, "prisma", "migrations"), path.join(out, "prisma", "migrations"), { recursive: true });
for (const f of [".env", ".env.local"]) rmSync(path.join(out, f), { force: true }); // never ship a developer's secrets

// Smoke test from outside the repo, so a missing dependency can't be papered over by the project's own node_modules.
const probe = path.join(out, "node_modules");
for (const dep of ["next", "react", "styled-jsx", "@prisma/client", ".prisma/client"])
  if (!existsSync(path.join(probe, dep))) throw new Error(`Standalone server is missing ${dep}`);
console.log(`Server ready in ${out}`);
