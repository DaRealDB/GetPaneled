// Opt-in: real AI. Analyzes a manuscript, then reviews a PPTX deck + transcript against it.
//   RUN_AI_E2E=1 SAMPLE_PDF=thesis.pdf SAMPLE_PPTX=deck.pptx pnpm vitest run test/presentation.e2e.test.ts
import { readFile } from "node:fs/promises";
import { afterAll, expect, it } from "vitest";
import { db } from "@/lib/db";
import { processManuscript } from "@/lib/manuscript/pipeline";
import type { PresentationAnalysis } from "@/lib/presentation/analysis-schema";
import { processPresentation } from "@/lib/presentation/pipeline";
import type { Slide } from "@/lib/presentation/slides";
import { deleteProjectFiles, saveFile } from "@/lib/storage";

const tag = `pres-e2e-${Date.now()}`;
let projectId = "";

afterAll(async () => {
  if (projectId) await deleteProjectFiles(projectId);
  await db.user.deleteMany({ where: { email: { startsWith: tag } } });
  await db.$disconnect();
});

it.runIf(process.env.RUN_AI_E2E === "1")("reviews slides and talk against the manuscript", async () => {
  const pdf = await readFile(process.env.SAMPLE_PDF!);
  const deck = await readFile(process.env.SAMPLE_PPTX!);
  const user = await db.user.create({ data: { email: `${tag}@test.local`, passwordHash: "x" } });
  projectId = (await db.researchProject.create({ data: { ownerId: user.id, title: "E2E" } })).id;
  const m = await db.manuscript.create({
    data: { projectId, originalName: "s.pdf", mimeType: "application/pdf", sizeBytes: pdf.length, storageKey: await saveFile(projectId, "pdf", pdf) },
  });
  await processManuscript(m.id, { ai: { mode: "ai", userId: user.id } });

  const transcript = "Um good morning. So our study is about peer tutoring for grade seven readers. Um we used a quasi experimental design " +
    "with one hundred twenty students. Basically the tutored group did better, so peer tutoring works for all learners in the country.";
  const p = await db.presentation.create({
    data: { projectId, manuscriptId: m.id, slidesName: "deck.pptx", slidesKey: await saveFile(projectId, "pptx", deck), transcript, transcriptSource: "typed", durationSec: 30, targetMinutes: 10 },
  });
  await processPresentation(p.id);

  const done = await db.presentation.findUniqueOrThrow({ where: { id: p.id } });
  expect(done.errorMessage).toBeNull();
  expect(done.status).toBe("READY");
  const slides = done.slides as Slide[];
  expect(slides).toHaveLength(5);
  expect(slides[3].text).toContain("t(118) = 5.33");
  const a = done.analysis as unknown as PresentationAnalysis & { delivery: { timing: { status: string } } };
  expect(a.delivery.timing.status).toBe("short");
  expect(a.flags.length).toBeGreaterThan(0);
  console.log(JSON.stringify({ summary: a.summary, flags: a.flags, scores: Object.fromEntries(Object.entries(a.sections).map(([k, v]) => [k, v.score])) }, null, 2));
}, 600_000);
