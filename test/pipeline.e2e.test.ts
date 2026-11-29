// Opt-in: calls the real AI (uses your Claude subscription, takes minutes).
//   RUN_AI_E2E=1 SAMPLE_PDF=/path/to/thesis.pdf pnpm vitest run test/pipeline.e2e.test.ts
import { readFile } from "node:fs/promises";
import { afterAll, expect, it } from "vitest";
import { db } from "@/lib/db";
import { processManuscript } from "@/lib/manuscript/pipeline";
import type { StoredProfile } from "@/lib/manuscript/profile-schema";
import { deleteProjectFiles, saveFile } from "@/lib/storage";

const tag = `e2e-${Date.now()}`;
let projectId = "";

afterAll(async () => {
  if (projectId) await deleteProjectFiles(projectId);
  await db.user.deleteMany({ where: { email: { startsWith: tag } } });
  await db.$disconnect();
});

it.runIf(process.env.RUN_AI_E2E === "1")("extracts, chunks and profiles a real PDF", async () => {
  const pdf = await readFile(process.env.SAMPLE_PDF!);
  const user = await db.user.create({ data: { email: `${tag}@test.local`, passwordHash: "x" } });
  projectId = (await db.researchProject.create({ data: { ownerId: user.id, title: "E2E" } })).id;
  const storageKey = await saveFile(projectId, "pdf", pdf);
  const m = await db.manuscript.create({
    data: { projectId, originalName: "s.pdf", mimeType: "application/pdf", sizeBytes: pdf.length, storageKey },
  });

  await processManuscript(m.id, { ai: { mode: "ai", userId: user.id } });

  const done = await db.manuscript.findUniqueOrThrow({ where: { id: m.id }, include: { profile: true, chunks: true } });
  expect(done.errorMessage).toBeNull();
  expect(done.status).toBe("READY");
  expect(done.chunks.every((c) => c.page !== null)).toBe(true);
  const data = done.profile!.data as StoredProfile;
  const known = new Set(done.chunks.map((c) => `C${c.ord}`));
  const allSources = [...Object.values(data.fields).flatMap((f) => f.sources), ...data.likelyQuestions.flatMap((q) => q.sources)];
  expect(allSources.length).toBeGreaterThan(0);
  expect(allSources.every((s) => known.has(s))).toBe(true);
  console.log(JSON.stringify({ chunks: done.chunks.length, design: data.fields.design, issues: data.issues, q: data.likelyQuestions.slice(0, 3) }, null, 2));
}, 600_000);
