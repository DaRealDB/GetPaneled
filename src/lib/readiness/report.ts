import "server-only";
import type { Prisma } from "@prisma/client";
import { db } from "@/lib/db";
import { averageScore, type Evaluation } from "@/lib/defense/rubric";
import type { StoredProfile } from "@/lib/manuscript/profile-schema";
import { presentationScore, type PresentationAnalysis } from "@/lib/presentation/analysis-schema";
import { buildStandardReport } from "@/lib/standard/session";
import { buildPlan, type ReportDetails } from "./plan";
import { READINESS_DIMENSIONS, SCORING_VERSION, scoreSession, type ReadinessResult } from "./score";

export type ReportData = { result: ReadinessResult } & ReportDetails;

/** Computes and stores the readiness report for a completed session. Safe to call repeatedly. */
export async function buildReport(sessionId: string) {
  const s = await db.defenseSession.findUnique({
    where: { id: sessionId },
    include: { turns: { orderBy: { ord: "asc" } }, manuscript: { include: { profile: true, chunks: { select: { ord: true, page: true, heading: true } } } } },
  });
  if (!s || s.status !== "COMPLETED") return null;
  if (s.mode === "standard") return buildStandardReport(s.id);
  const evaluated = s.turns
    .filter((t) => t.evaluation)
    .map((t) => ({ ord: t.ord, category: t.category, question: t.question, sources: t.sources, evaluation: t.evaluation as Evaluation }));
  // The presentation reviewed most recently before this session ended counts toward its report.
  const pres = await db.presentation.findFirst({
    where: { projectId: s.projectId, status: "READY", createdAt: { lte: s.endedAt ?? new Date() } },
    orderBy: { createdAt: "desc" },
  });
  const presScore = pres?.analysis ? presentationScore(pres.analysis as unknown as PresentationAnalysis) : null;
  const result = scoreSession(evaluated, presScore);
  const profile = s.manuscript.profile?.data as StoredProfile | undefined;
  const details = buildPlan({
    result,
    turns: evaluated.map((t) => ({ ...t, avg: averageScore(t.evaluation) })),
    unanswered: s.turns.filter((t) => !t.answer).length,
    askedCategories: new Set(s.turns.map((t) => t.category)),
    likelyQuestions: profile?.likelyQuestions ?? [],
    chunks: new Map(s.manuscript.chunks.map((c) => [c.ord, c])),
  });
  const data: ReportData = { result, ...details };
  const weights = Object.fromEntries(Object.entries(READINESS_DIMENSIONS).map(([k, d]) => [k, d.weight]));
  const fields = { scoringVersion: SCORING_VERSION, rubricVersion: s.rubricVersion, weights, overall: result.overall, data: data as unknown as Prisma.InputJsonValue };
  return db.readinessReport.upsert({ where: { sessionId }, create: { sessionId, mode: "ai", ...fields }, update: fields });
}
