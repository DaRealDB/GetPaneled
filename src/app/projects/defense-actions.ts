"use server";
import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { z } from "zod/v4";
import { LIMITS, rateLimit, tooMany } from "@/lib/rate-limit";
import { requireUser } from "@/lib/auth";
import { requireOwnedProject, requireOwnedSession } from "@/lib/authz";
import { audit, db } from "@/lib/db";
import { advance, assist } from "@/lib/defense/engine";
import { RUBRIC_VERSION } from "@/lib/defense/rubric";
import { PANELISTS } from "@/lib/panel";
import { buildReport, type ReportData } from "@/lib/readiness/report";
import type { ActionState } from "./actions";
import { effectiveMode } from "@/lib/mode";
import type { StoredProfile } from "@/lib/manuscript/profile-schema";
import { BANK_VERSION } from "@/lib/standard/bank";
import { defaultTimer } from "@/lib/standard/engine";
import { advanceStandard, recordSelfCheck, recordStandardAnswer, retryOrMoveOn, saveReview, standardHint } from "@/lib/standard/session";
import { RESEARCH_TYPES, TOPICS } from "@/lib/standard/types";

const PANEL_IDS = PANELISTS.map((p) => p.id) as [string, ...string[]];
const level = z.coerce.number().int().min(1).max(5);
const setupInput = z.object({
  difficulty: level,
  strictness: level,
  confidence: level,
  panelistIds: z.array(z.enum(PANEL_IDS)).min(1, "Pick at least one panelist.").max(5),
  questionCount: z.coerce.number().int().refine((n) => [3, 5, 8, 12].includes(n)),
  feedbackMode: z.enum(["each", "end"]),
  allowHints: z.boolean(),
  timeLimitSec: z.coerce.number().int().refine((n) => [0, 60, 120, 180, 300].includes(n)),
});

const roomPath = (projectId: string, sessionId: string) => `/projects/${projectId}/defend/${sessionId}`;
const message = (e: unknown) => (e instanceof Error ? e.message : "The panel is unavailable right now.");

export async function startDefense(projectId: string, _: ActionState, form: FormData): Promise<ActionState> {
  const user = await requireUser();
  const mode = effectiveMode(user.mode);
  if (mode === "ai") { const l = rateLimit(`ai:${user.id}`, LIMITS.ai); if (!l.ok) return { error: tooMany(l.retryAfterSec) }; }
  await requireOwnedProject(user.id, projectId);
  const parsed = setupInput.safeParse({
    ...Object.fromEntries(form),
    panelistIds: form.getAll("panelistIds"),
    allowHints: form.get("allowHints") === "on",
  });
  if (!parsed.success) return { error: parsed.error.issues[0].message };
  const manuscript = await db.manuscript.findFirst({ where: { projectId }, orderBy: { createdAt: "desc" }, include: { profile: true } });
  if (manuscript?.status !== "READY" || !manuscript.profile?.confirmedAt)
    return { error: "Verify your research profile before starting a defense." };

  const { timeLimitSec, panelistIds, ...rest } = parsed.data;
  // Keep panel order consistent with the roster, not checkbox order.
  const ordered = PANEL_IDS.filter((id) => panelistIds.includes(id));

  if (mode === "standard") {
    const rtForm = String(form.get("researchType") ?? "");
    const profileType = (manuscript.profile.data as StoredProfile).researchType;
    const researchType = rtForm in RESEARCH_TYPES ? rtForm : profileType ?? "other";
    const focus = form.getAll("topics").map(String).filter((t) => t in TOPICS);
    const session = await db.defenseSession.create({
      data: {
        ...rest, mode: "standard", researchType, bankVersion: BANK_VERSION, focus, panelistIds: ordered,
        timeLimitSec: defaultTimer(rest.strictness, timeLimitSec || null), projectId, manuscriptId: manuscript.id, rubricVersion: BANK_VERSION,
      },
    });
    await audit(user.id, "defense.start", session.id);
    await advanceStandard(session.id);
    redirect(roomPath(projectId, session.id));
  }
  const session = await db.defenseSession.create({
    data: { ...rest, mode: "ai", panelistIds: ordered, timeLimitSec: timeLimitSec || null, projectId, manuscriptId: manuscript.id, rubricVersion: RUBRIC_VERSION },
  });
  await audit(user.id, "defense.start", session.id);
  try {
    await advance(session.id);
  } catch (e) {
    console.error(`[defense ${session.id}] first question failed:`, message(e));
    // The room shows a retry button when there is no current question.
  }
  redirect(roomPath(projectId, session.id));
}

export async function submitAnswer(sessionId: string, _: ActionState, form: FormData): Promise<ActionState> {
  const user = await requireUser();
  { const l = rateLimit(`ai:${user.id}`, LIMITS.ai); if (!l.ok) return { error: tooMany(l.retryAfterSec) }; }
  const session = await requireOwnedSession(user.id, sessionId);
  if (session.status !== "IN_PROGRESS") return { error: "This session has ended." };
  const answer = z.string().trim().min(1, "Write an answer first.").max(6000, "Keep answers under 6,000 characters.").safeParse(form.get("answer"));
  if (!answer.success) return { error: answer.error.issues[0].message };
  const turnId = String(form.get("turnId") ?? "");
  // Save first so the answer survives any AI failure; the where clause also blocks double submits.
  const saved = await db.defenseTurn.updateMany({
    where: { id: turnId, sessionId, answer: null },
    data: { answer: answer.data, answeredAt: new Date() },
  });
  if (saved.count === 0) return { error: "This question was already answered." };
  try {
    await advance(sessionId);
  } catch (e) {
    revalidatePath(roomPath(session.projectId, sessionId));
    return { error: `Your answer is saved, but the panel couldn't respond: ${message(e)}` };
  }
  revalidatePath(roomPath(session.projectId, sessionId));
  return { ok: "submitted" };
}

export async function retryPanel(sessionId: string): Promise<ActionState> {
  const user = await requireUser();
  { const l = rateLimit(`ai:${user.id}`, LIMITS.ai); if (!l.ok) return { error: tooMany(l.retryAfterSec) }; }
  const session = await requireOwnedSession(user.id, sessionId);
  try {
    await advance(sessionId);
  } catch (e) {
    return { error: message(e) };
  }
  revalidatePath(roomPath(session.projectId, sessionId));
  return { ok: "ok" };
}

export async function requestAssist(turnId: string, type: "clarify" | "hint"): Promise<ActionState> {
  const user = await requireUser();
  { const l = rateLimit(`ai:${user.id}`, LIMITS.ai); if (!l.ok) return { error: tooMany(l.retryAfterSec) }; }
  const turn = await db.defenseTurn.findFirst({ where: { id: turnId, session: { project: { ownerId: user.id } } }, include: { session: true } });
  if (!turn || turn.answer || turn.session.status !== "IN_PROGRESS") return { error: "This question is no longer open." };
  if (type === "hint" && !turn.session.allowHints) return { error: "Hints are turned off for this session." };
  if (((turn.assists as unknown[]) ?? []).length >= 3) return { error: "You've used all help for this question." };
  try {
    await assist(turn.id, type);
  } catch (e) {
    return { error: message(e) };
  }
  revalidatePath(roomPath(turn.session.projectId, turn.sessionId));
  return { ok: "ok" };
}

export async function endSession(sessionId: string) {
  const user = await requireUser();
  const session = await requireOwnedSession(user.id, sessionId);
  if (session.status === "IN_PROGRESS")
    await db.defenseSession.update({ where: { id: sessionId }, data: { status: "COMPLETED", endedEarly: true, endedAt: new Date() } });
  await buildReport(sessionId);
  await audit(user.id, "defense.end", sessionId);
  redirect(roomPath(session.projectId, sessionId));
}

/** Weakness Hunter: a short session aimed at the weakest areas from a session's report. */
export async function startWeaknessSession(fromSessionId: string) {
  const user = await requireUser();
  const from = await requireOwnedSession(user.id, fromSessionId);
  const report = await db.readinessReport.findUnique({ where: { sessionId: from.id } });
  if (from.mode === "standard") {
    // Standard drill: weakest topics from the self-assessment, rule-based, no AI.
    const weak = ((report?.data as { weakTopics?: string[] } | undefined)?.weakTopics ?? []).filter((t) => t in TOPICS);
    const session = await db.defenseSession.create({
      data: {
        projectId: from.projectId, manuscriptId: from.manuscriptId, difficulty: from.difficulty, strictness: from.strictness,
        panelistIds: from.panelistIds, questionCount: 3, feedbackMode: "each", allowHints: from.allowHints, timeLimitSec: from.timeLimitSec,
        rubricVersion: BANK_VERSION, bankVersion: BANK_VERSION, mode: "standard", researchType: from.researchType, focus: weak,
      },
    });
    await audit(user.id, "defense.start_weakness", session.id);
    await advanceStandard(session.id);
    redirect(roomPath(from.projectId, session.id));
  }
  if (effectiveMode(user.mode) !== "ai") throw new Error("This drill uses AI. Switch to AI-Enhanced Mode, or start a Standard session.");
  { const l = rateLimit(`ai:${user.id}`, LIMITS.ai); if (!l.ok) throw new Error(tooMany(l.retryAfterSec)); }
  const focus = ((report?.data as ReportData | undefined)?.plan ?? []).map((p) => p.key);
  if (!focus.length) redirect(`/projects/${from.projectId}/defend`);
  const session = await db.defenseSession.create({
    data: {
      projectId: from.projectId, manuscriptId: from.manuscriptId, difficulty: from.difficulty, strictness: from.strictness,
      panelistIds: from.panelistIds, questionCount: 3, feedbackMode: "each", allowHints: from.allowHints,
      timeLimitSec: from.timeLimitSec, rubricVersion: RUBRIC_VERSION, focus, mode: "ai",
    },
  });
  await audit(user.id, "defense.start_weakness", session.id);
  try {
    await advance(session.id);
  } catch (e) {
    console.error(`[defense ${session.id}] first question failed:`, message(e));
  }
  redirect(roomPath(from.projectId, session.id));
}

export async function deleteSession(sessionId: string) {
  const user = await requireUser();
  const session = await requireOwnedSession(user.id, sessionId);
  await db.defenseSession.delete({ where: { id: sessionId } });
  await audit(user.id, "defense.delete", sessionId);
  redirect(`/projects/${session.projectId}`);
}

// ── Standard Mode (rule-based, no AI) ──────────────────────────────────────────────

async function ownedTurn(turnId: string) {
  const user = await requireUser();
  const turn = await db.defenseTurn.findUnique({ where: { id: turnId }, select: { sessionId: true } });
  if (!turn) throw new Error("Question not found.");
  const session = await requireOwnedSession(user.id, turn.sessionId);
  return { user, session };
}

export async function standardRespond(turnId: string, _: ActionState, form: FormData): Promise<ActionState> {
  const { session } = await ownedTurn(turnId);
  const outcome = form.get("outcome");
  if (outcome !== "answered" && outcome !== "dont_know" && outcome !== "skipped") return { error: "Choose how to respond." };
  const answer = String(form.get("answer") ?? "").trim().slice(0, 6000);
  if (outcome === "answered" && !answer) return { error: "Write your answer first, or choose “I don't know” or Skip." };
  try {
    await recordStandardAnswer(turnId, outcome, answer, form.get("covered") === "on");
  } catch (e) {
    return { error: message(e) };
  }
  revalidatePath(roomPath(session.projectId, session.id));
  return { ok: "saved" };
}

export async function standardSelfCheck(turnId: string, _: ActionState, form: FormData): Promise<ActionState> {
  const { session } = await ownedTurn(turnId);
  try {
    await recordSelfCheck(turnId, form.getAll("covered").map(Number));
  } catch (e) {
    return { error: message(e) };
  }
  revalidatePath(roomPath(session.projectId, session.id));
  return { ok: "saved" };
}

export async function standardAfterDontKnow(turnId: string, choice: "retry" | "move_on") {
  const { session } = await ownedTurn(turnId);
  await retryOrMoveOn(turnId, choice);
  revalidatePath(roomPath(session.projectId, session.id));
}

export async function standardHintAction(turnId: string) {
  const { session } = await ownedTurn(turnId);
  await standardHint(turnId);
  revalidatePath(roomPath(session.projectId, session.id));
}

export async function submitReview(sessionId: string, _: ActionState, form: FormData): Promise<ActionState> {
  const user = await requireUser();
  const session = await requireOwnedSession(user.id, sessionId);
  const reviewer = String(form.get("reviewer") ?? "").trim();
  if (!reviewer) return { error: "Enter the reviewer's name, so the report can say who assessed the answers." };
  const turnIds = form.getAll("turnId").map(String);
  const marks = turnIds.map((id) => ({ turnId: id, covered: form.getAll(`covered:${id}`).map(Number), comment: String(form.get(`comment:${id}`) ?? "") }));
  try {
    await saveReview(sessionId, reviewer, marks);
  } catch (e) {
    return { error: message(e) };
  }
  await audit(user.id, "defense.review", sessionId);
  redirect(`/projects/${session.projectId}/reports/${sessionId}`);
}
