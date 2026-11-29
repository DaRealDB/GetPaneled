import Link from "next/link";
import { notFound } from "next/navigation";
import { EvaluationCard } from "@/components/evaluation";
import { Sources } from "@/components/sources";
import { Badge, Icon, PanelistAvatar } from "@/components/ui";
import { requireUser } from "@/lib/auth";
import { requireOwnedSession } from "@/lib/authz";
import { db } from "@/lib/db";
import { averageScore, DIFFICULTY, STRICTNESS, type Evaluation } from "@/lib/defense/rubric";
import { panelist, VOICE_PITCH, type PanelistId } from "@/lib/panel";
import { ReadAloud } from "@/components/speech";
import { deleteSession, endSession, requestAssist, retryPanel, submitAnswer } from "../../../defense-actions";
import { AnswerForm, AssistButton, RetryPanel } from "../../../defense-forms";
import { ConfirmButton } from "../../../forms";
import { StandardRoom } from "./standard-room";
import type { StoredProfile } from "@/lib/manuscript/profile-schema";

const BASIS = { quoted: "From your manuscript", inferred: "Panel inference", missing: "About something not in the manuscript" } as const;

export default async function DefenseRoom({ params }: { params: Promise<{ id: string; sessionId: string }> }) {
  const user = await requireUser();
  const { id, sessionId } = await params;
  const s = await requireOwnedSession(user.id, sessionId);
  if (s.projectId !== id) notFound();
  const [turns, chunks, project] = await Promise.all([
    db.defenseTurn.findMany({ where: { sessionId }, orderBy: { ord: "asc" } }),
    db.documentChunk.findMany({ where: { manuscriptId: s.manuscriptId }, select: { ord: true, page: true, heading: true, text: true } }),
    db.researchProject.findUniqueOrThrow({ where: { id } }),
  ]);
  const chunkMap = new Map(chunks.map((c) => [c.ord, c]));
  if (s.mode === "standard") {
    const profile = await db.researchProfile.findUnique({ where: { manuscriptId: s.manuscriptId } });
    return <StandardRoom s={s} turns={turns} chunkMap={chunkMap} profile={(profile?.data as StoredProfile | undefined) ?? null} projectId={id} projectTitle={project.title} />;
  }
  const current = turns.at(-1);
  const open = s.status === "IN_PROGRESS" && current && !current.answer ? current : null;
  const previous = open ? turns.slice(0, -1) : turns;
  const lastEvaluated = [...previous].reverse().find((t) => t.evaluation);
  const mainDone = turns.filter((t) => t.kind === "main" && t.answer).length;
  const evaluated = turns.filter((t) => t.evaluation);
  const showFeedback = s.feedbackMode === "each" || s.status === "COMPLETED";
  const avg = evaluated.length ? evaluated.reduce((a, t) => a + averageScore(t.evaluation as Evaluation), 0) / evaluated.length : null;

  return (
    <div className="space-y-6">
      {/* Panel bar: a calm, focused room. No decorative animation here. */}
      <div className="card flex flex-wrap items-center justify-between gap-4 p-4">
        <div className="flex items-center gap-3">
          {s.panelistIds.map((pid) => (
            <span key={pid} className={open && open.panelistId !== pid ? "opacity-40" : ""}>
              <PanelistAvatar id={pid as PanelistId} ring={open?.panelistId === pid} />
            </span>
          ))}
        </div>
        <div className="flex flex-wrap items-center gap-2 text-xs">
          <Badge>{DIFFICULTY[s.difficulty - 1].name}</Badge>
          <Badge>{STRICTNESS[s.strictness - 1].name}</Badge>
          <Badge tone="accent">Question {Math.min(mainDone + (open?.kind === "main" ? 1 : 0), s.questionCount)} of {s.questionCount}</Badge>
          {s.status === "IN_PROGRESS" && (
            <form action={endSession.bind(null, s.id)}>
              <ConfirmButton label="End session" confirmText="End this session now? You'll get feedback on the questions answered so far." className="btn-ghost px-3 py-1 text-xs" />
            </form>
          )}
        </div>
      </div>
      <div className="h-1 overflow-hidden rounded-full bg-border" aria-hidden>
        <div className="h-full bg-gradient-to-r from-accent to-accent-2 transition-all" style={{ width: `${(mainDone / s.questionCount) * 100}%` }} />
      </div>

      {s.status === "COMPLETED" && (
        <section className="card relative overflow-hidden">
          <div className="absolute -right-16 -top-16 h-48 w-48 rounded-full bg-accent/15 blur-3xl" aria-hidden />
          <p className="text-xs font-medium uppercase tracking-[0.2em] text-accent">Session complete{s.endedEarly ? " · ended early" : ""}</p>
          <h1 className="font-display mt-2 text-3xl font-semibold">You faced the panel.</h1>
          <p className="mt-2 text-sm text-muted">
            {evaluated.length} answer{evaluated.length === 1 ? "" : "s"} evaluated
            {avg !== null && <> · average rubric score {avg.toFixed(1)}/5</>}
          </p>
          <div className="mt-5 flex flex-wrap gap-2">
            {evaluated.length > 0 && <Link href={`/projects/${id}/reports/${s.id}`} className="btn">See your readiness report <Icon name="arrow" className="h-4 w-4" /></Link>}
            <Link href={`/projects/${id}/defend`} className="btn-ghost">Defend again</Link>
            <Link href={`/projects/${id}`} className="btn-ghost">Back to project</Link>
          </div>
        </section>
      )}

      {s.status === "IN_PROGRESS" && lastEvaluated && showFeedback && (
        <details className="card group" open>
          <summary className="flex cursor-pointer list-none items-center justify-between">
            <span className="font-medium">Feedback on your last answer</span>
            <span className="text-xs text-muted group-open:hidden">Show</span>
          </summary>
          <div className="mt-4"><EvaluationCard e={lastEvaluated.evaluation as Evaluation} chunks={chunkMap} /></div>
        </details>
      )}

      {open && (
        <section className="card border-accent/30 p-6 sm:p-8">
          <div className="flex items-center gap-3">
            <PanelistAvatar id={open.panelistId as PanelistId} size="lg" />
            <div>
              <p className="font-medium">{panelist(open.panelistId).name}</p>
              <p className="text-xs capitalize text-muted">{open.kind === "followup" ? "Follow-up" : open.category} question</p>
            </div>
          </div>
          <p className="font-display mt-6 text-2xl leading-snug sm:text-[1.7rem]">{open.question}</p>
          <div className="mt-3 flex flex-wrap items-center gap-2">
            <Badge tone={open.basis === "quoted" ? "good" : open.basis === "missing" ? "bad" : "warn"}>{BASIS[open.basis as keyof typeof BASIS]}</Badge>
          </div>
          <Sources ords={open.sources} chunks={chunkMap} />

          {(open.assists as { type: string; text: string }[]).map((a, i) => (
            <div key={i} className="mt-4 rounded-xl border border-border bg-background/60 p-3 text-sm">
              <span className="font-medium text-accent-2">{a.type === "hint" ? "Hint" : "Clarification"}:</span> <span className="text-muted">{a.text}</span>
            </div>
          ))}
          <div className="mt-4 flex flex-wrap gap-2">
            <ReadAloud text={open.question} pitch={VOICE_PITCH[open.panelistId as PanelistId] ?? 1} />
            <AssistButton action={requestAssist.bind(null, open.id, "clarify")} label="Ask to clarify" />
            {s.allowHints && <AssistButton action={requestAssist.bind(null, open.id, "hint")} label="Hint" />}
          </div>

          <div className="mt-6 border-t border-border pt-6">
            <AnswerForm key={open.id} action={submitAnswer.bind(null, s.id)} turnId={open.id} timeLimitSec={s.timeLimitSec} />
          </div>
        </section>
      )}

      {s.status === "IN_PROGRESS" && !open && (
        <section className="card">
          <h2 className="font-medium">{turns.length ? "The panel hasn’t responded yet" : "The panel isn’t ready yet"}</h2>
          <p className="mt-1 text-sm text-muted">
            {turns.length ? "Your answer is saved. Retry to get feedback and the next question." : "We couldn’t prepare the first question. Check that Claude is available, then retry."}
          </p>
          <div className="mt-4"><RetryPanel action={retryPanel.bind(null, s.id)} /></div>
        </section>
      )}

      {previous.length > 0 && (
        <section className="space-y-3">
          <h2 className="text-sm font-medium uppercase tracking-wider text-muted">{s.status === "COMPLETED" ? "Your answers and feedback" : "Earlier in this session"}</h2>
          {previous.map((t) => (
            <details key={t.id} className="card group p-5" open={s.status === "COMPLETED"}>
              <summary className="flex cursor-pointer list-none items-start gap-3">
                <PanelistAvatar id={t.panelistId as PanelistId} size="sm" />
                <span className="min-w-0 flex-1">
                  <span className="block text-xs text-muted">#{t.ord} · {panelist(t.panelistId).name} · {t.kind === "followup" ? "follow-up" : t.category}</span>
                  <span className="mt-1 block font-medium leading-snug">{t.question}</span>
                </span>
                {t.evaluation && showFeedback ? <Badge tone="accent">{averageScore(t.evaluation as Evaluation).toFixed(1)}/5</Badge> : null}
              </summary>
              <div className="mt-4 space-y-4 pl-11">
                <Sources ords={t.sources} chunks={chunkMap} />
                <div className="rounded-xl border border-border bg-background/50 p-3 text-sm">
                  <p className="text-xs font-medium text-muted">Your answer</p>
                  <p className="mt-1 whitespace-pre-line">{t.answer ?? <span className="italic text-muted">Not answered</span>}</p>
                </div>
                {t.evaluation && showFeedback && <EvaluationCard e={t.evaluation as Evaluation} chunks={chunkMap} />}
              </div>
            </details>
          ))}
        </section>
      )}

      {s.status === "COMPLETED" && (
        <form action={deleteSession.bind(null, s.id)} className="text-right">
          <ConfirmButton label="Delete this session" confirmText="Delete this session and its answers permanently?" className="btn-ghost text-xs text-muted" />
        </form>
      )}
      <p className="text-center text-xs text-muted">{project.title}{s.aiModel ? ` · AI-Enhanced · ${s.aiProvider} ${s.aiModel}` : " · AI-Enhanced"}</p>
    </div>
  );
}
