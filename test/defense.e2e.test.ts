// Opt-in: real AI. Runs analysis, then a defense exchange (first question, a vague answer, evaluation + next).
//   RUN_AI_E2E=1 SAMPLE_PDF=/path/to/thesis.pdf pnpm vitest run test/defense.e2e.test.ts
import { readFile } from "node:fs/promises";
import { afterAll, expect, it } from "vitest";
import { db } from "@/lib/db";
import { advance, assist } from "@/lib/defense/engine";
import { RUBRIC_VERSION, type Evaluation } from "@/lib/defense/rubric";
import { processManuscript } from "@/lib/manuscript/pipeline";
import { deleteProjectFiles, saveFile } from "@/lib/storage";

const tag = `defense-e2e-${Date.now()}`;
let projectId = "";

afterAll(async () => {
  if (projectId) await deleteProjectFiles(projectId);
  await db.user.deleteMany({ where: { email: { startsWith: tag } } });
  await db.$disconnect();
});

it.runIf(process.env.RUN_AI_E2E === "1")("runs a grounded defense exchange", async () => {
  const pdf = await readFile(process.env.SAMPLE_PDF!);
  const user = await db.user.create({ data: { email: `${tag}@test.local`, passwordHash: "x" } });
  projectId = (await db.researchProject.create({ data: { ownerId: user.id, title: "E2E" } })).id;
  const storageKey = await saveFile(projectId, "pdf", pdf);
  const m = await db.manuscript.create({ data: { projectId, originalName: "s.pdf", mimeType: "application/pdf", sizeBytes: pdf.length, storageKey } });
  await processManuscript(m.id, { ai: { mode: "ai", userId: user.id } });
  await db.researchProfile.update({ where: { manuscriptId: m.id }, data: { confirmedAt: new Date() } });

  const s = await db.defenseSession.create({
    data: { projectId, manuscriptId: m.id, difficulty: 3, strictness: 4, panelistIds: ["chair", "method", "critic"], questionCount: 2, feedbackMode: "each", rubricVersion: RUBRIC_VERSION },
  });
  await advance(s.id);
  const [first] = await db.defenseTurn.findMany({ where: { sessionId: s.id } });
  expect(first).toMatchObject({ ord: 1, kind: "main" });
  expect(["chair", "method", "critic"]).toContain(first.panelistId);

  await assist(first.id, "hint");
  expect((await db.defenseTurn.findUniqueOrThrow({ where: { id: first.id } })).assists).toHaveLength(1);

  await db.defenseTurn.update({ where: { id: first.id }, data: { answer: "It's about tutoring. It worked because scores went up.", answeredAt: new Date() } });
  await advance(s.id);
  const turns = await db.defenseTurn.findMany({ where: { sessionId: s.id }, orderBy: { ord: "asc" } });
  const evaluation = turns[0].evaluation as Evaluation;
  expect(evaluation.scores.justification).toBeLessThanOrEqual(3); // a vague answer should not score high
  expect(turns).toHaveLength(2);
  console.log(JSON.stringify({ q1: first.question, q1sources: first.sources, hint: turns[0].assists, evaluation, next: turns[1] }, null, 2));

  // Answer until the panel ends the session; the readiness report must be built automatically.
  const answer = "We used a quasi-experimental nonequivalent group design because random assignment wasn't possible within intact classes. The trade-off is weaker causal claims, so we compared posttest means with a t-test; ANCOVA on pretest scores would be stronger.";
  for (let i = 0; i < 6; i++) {
    const s2 = await db.defenseSession.findUniqueOrThrow({ where: { id: s.id }, include: { turns: { orderBy: { ord: "asc" } } } });
    if (s2.status === "COMPLETED") break;
    const open = s2.turns.at(-1)!;
    await db.defenseTurn.update({ where: { id: open.id }, data: { answer, answeredAt: new Date() } });
    await advance(s.id);
  }
  const done = await db.defenseSession.findUniqueOrThrow({ where: { id: s.id }, include: { report: true, turns: true } });
  expect(done.status).toBe("COMPLETED");
  expect(done.turns.filter((t) => t.kind === "main")).toHaveLength(2); // question count respected
  expect(done.report?.overall).toBeGreaterThanOrEqual(0);
  console.log(JSON.stringify({ turns: done.turns.length, overall: done.report?.overall, scoring: done.report?.scoringVersion }));
}, 900_000);
