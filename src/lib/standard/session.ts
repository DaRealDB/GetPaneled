import "server-only";
import type { Prisma } from "@prisma/client";
import { db } from "@/lib/db";
import type { PanelistId } from "@/lib/panel";
import { BANK_VERSION, QUESTION_BY_ID } from "./bank";
import { hintsAllowed, nextStep, type StdConfig, type StdTurn } from "./engine";
import { scoreStandard, STD_SCORING_VERSION, type StdTurnRow } from "./score";
import { RESEARCH_TYPES, TOPICS, type ResearchType, type Topic } from "./types";

type SessionRow = Prisma.DefenseSessionGetPayload<{ include: { turns: true } }>;

export function configOf(s: SessionRow): StdConfig {
  return {
    researchType: (s.researchType && s.researchType in RESEARCH_TYPES ? s.researchType : "other") as ResearchType,
    difficulty: s.difficulty,
    strictness: s.strictness,
    panel: s.panelistIds as PanelistId[],
    count: s.questionCount,
    focus: s.focus.filter((f): f is Topic => f in TOPICS),
    seed: s.id,
  };
}

const asTurn = (t: SessionRow["turns"][number]): StdTurn => ({
  kind: t.kind, questionId: t.questionId, category: t.category, outcome: t.outcome, selfCheck: t.selfCheck as StdTurn["selfCheck"],
});

async function load(sessionId: string) {
  return db.defenseSession.findUniqueOrThrow({ where: { id: sessionId }, include: { turns: { orderBy: { ord: "asc" } } } });
}

/** Creates the next question or completes the session. Rule-based; never calls AI. */
export async function advanceStandard(sessionId: string) {
  const s = await load(sessionId);
  if (s.mode !== "standard" || s.status !== "IN_PROGRESS") return;
  const next = nextStep(configOf(s), s.turns.map(asTurn));
  const ord = (s.turns.at(-1)?.ord ?? 0) + 1;
  if (!next) {
    await db.defenseSession.update({ where: { id: s.id }, data: { status: "COMPLETED", endedAt: new Date() } });
    await buildStandardReport(s.id);
    return;
  }
  if (next.kind === "main")
    await db.defenseTurn.create({
      data: { sessionId: s.id, ord, kind: "main", panelistId: next.panelistId, category: next.question.topic, question: next.question.text, basis: "bank", sources: [], questionId: next.question.id, reason: next.reason },
    });
  else
    await db.defenseTurn.create({
      data: { sessionId: s.id, ord, kind: "followup", panelistId: next.panelistId, category: next.topic, question: next.text, basis: "bank", sources: [], questionId: next.questionId, reason: next.reason },
    });
}

async function currentTurn(turnId: string) {
  const t = await db.defenseTurn.findUniqueOrThrow({ where: { id: turnId }, include: { session: { include: { turns: { orderBy: { ord: "asc" } } } } } });
  if (t.session.mode !== "standard" || t.session.status !== "IN_PROGRESS") throw new Error("This session isn't running.");
  if (t.session.turns.at(-1)?.id !== t.id) throw new Error("That question has already moved on.");
  return t;
}

/** Records the student's response. Skips move on immediately; answers wait for the self-check. */
export async function recordStandardAnswer(turnId: string, outcome: "answered" | "dont_know" | "skipped", answer: string, followupCovered?: boolean) {
  const t = await currentTurn(turnId);
  if (t.outcome) throw new Error("You already responded to this question.");
  const data: Prisma.DefenseTurnUpdateInput = { outcome, answer: outcome === "answered" ? answer : outcome === "dont_know" ? (answer || null) : null, answeredAt: new Date() };
  if (t.kind === "followup" && outcome === "answered") data.selfCheck = { covered: followupCovered ? [0] : [] };
  await db.defenseTurn.update({ where: { id: t.id }, data });
  if (outcome === "skipped" || t.kind === "followup") await advanceStandard(t.sessionId);
}

/** The student's checklist for a main or retry answer, then the rules decide the next question or follow-up. */
export async function recordSelfCheck(turnId: string, covered: number[]) {
  const t = await currentTurn(turnId);
  if (t.outcome !== "answered" || t.kind === "followup") throw new Error("Nothing to self-check here.");
  const q = t.questionId ? QUESTION_BY_ID.get(t.questionId) : null;
  if (!q) throw new Error("Unknown question.");
  const max = q.elements.length + (t.session.strictness >= 3 ? 1 : 0);
  const clean = [...new Set(covered)].filter((i) => Number.isInteger(i) && i >= 0 && i < max).sort();
  await db.defenseTurn.update({ where: { id: t.id }, data: { selfCheck: { covered: clean } } });
  await advanceStandard(t.sessionId);
}

/** After "I don't know": try the same question once more, or move on. */
export async function retryOrMoveOn(turnId: string, choice: "retry" | "move_on") {
  const t = await currentTurn(turnId);
  if (t.outcome !== "dont_know") throw new Error("Only available after “I don't know”.");
  if (choice === "move_on" || t.kind === "retry") return advanceStandard(t.sessionId);
  await db.defenseTurn.create({
    data: { sessionId: t.sessionId, ord: t.ord + 1, kind: "retry", panelistId: t.panelistId, category: t.category, question: t.question, basis: "bank", sources: [], questionId: t.questionId, reason: "Second try after reviewing what a strong answer covers" },
  });
}

/** A predefined clue from the question bank, when the panel's strictness allows hints. */
export async function standardHint(turnId: string) {
  const t = await currentTurn(turnId);
  if (!hintsAllowed(t.session.strictness, t.session.allowHints)) throw new Error("Hints are off for this session.");
  const base = t.questionId?.split("#")[0];
  const q = base ? QUESTION_BY_ID.get(base) : null;
  const text = t.kind === "followup" ? `Think about: ${q?.elements[Number(t.questionId!.split("#")[1])]?.text ?? q?.hint}` : (q?.hint ?? "");
  const assists = [...((t.assists as { type: string; text: string }[]) ?? []), { type: "hint", text }];
  await db.defenseTurn.update({ where: { id: t.id }, data: { assists } });
}

/** A classmate or adviser on this device marks which elements each answer covered. */
export async function saveReview(sessionId: string, reviewer: string, marks: { turnId: string; covered: number[]; comment: string }[]) {
  const s = await load(sessionId);
  if (s.mode !== "standard" || s.status !== "COMPLETED") throw new Error("Reviews are for completed Standard sessions.");
  const byId = new Map(s.turns.map((t) => [t.id, t]));
  await db.$transaction(
    marks
      .filter((m) => byId.get(m.turnId) && (byId.get(m.turnId)!.kind === "main" || byId.get(m.turnId)!.kind === "retry"))
      .map((m) => db.defenseTurn.update({ where: { id: m.turnId }, data: { review: { reviewer: reviewer.slice(0, 80), covered: m.covered.filter(Number.isInteger), comment: m.comment.slice(0, 1000) } } })),
  );
  await buildStandardReport(sessionId);
}

export async function buildStandardReport(sessionId: string) {
  const s = await load(sessionId);
  if (s.status !== "COMPLETED") return null;
  const rows: StdTurnRow[] = s.turns.map((t) => ({
    ord: t.ord, kind: t.kind, questionId: t.questionId, question: t.question, category: t.category, outcome: t.outcome,
    selfCheck: t.selfCheck as StdTurnRow["selfCheck"], review: t.review as StdTurnRow["review"], assists: (t.assists as { type: string }[]) ?? [], answeredAt: t.answeredAt,
  }));
  const data = scoreStandard(rows, { planned: s.questionCount, strictness: s.strictness, bankVersion: s.bankVersion ?? BANK_VERSION });
  const fields = {
    mode: "standard", scoringVersion: STD_SCORING_VERSION, rubricVersion: data.bankVersion, weights: {},
    overall: data.self.overall, data: data as unknown as Prisma.InputJsonValue,
  };
  return db.readinessReport.upsert({ where: { sessionId }, create: { sessionId, ...fields }, update: fields });
}
