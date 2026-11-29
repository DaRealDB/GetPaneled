import Link from "next/link";
import type { DefenseSession, DefenseTurn } from "@prisma/client";
import { Sources } from "@/components/sources";
import { ReadAloud } from "@/components/speech";
import { Badge, Icon, PanelistAvatar } from "@/components/ui";
import { DIFFICULTY, STRICTNESS } from "@/lib/defense/rubric";
import type { ProfileFieldKey, StoredProfile } from "@/lib/manuscript/profile-schema";
import { panelist, VOICE_PITCH, type PanelistId } from "@/lib/panel";
import { QUESTION_BY_ID } from "@/lib/standard/bank";
import { elementsFor, hintsAllowed } from "@/lib/standard/engine";
import { DIM_LABEL } from "@/lib/standard/score";
import { RESEARCH_TYPES, TOPICS, type Topic } from "@/lib/standard/types";
import { deleteSession, endSession, standardAfterDontKnow, standardHintAction, standardRespond, standardSelfCheck } from "../../../defense-actions";
import { ConfirmButton } from "../../../forms";
import { SelfCheckForm, StandardAnswerForm } from "../../../standard-forms";

/** Which profile field holds the manuscript section a topic is about, so questions can point at the student's own text. */
const TOPIC_FIELD: Record<Topic, ProfileFieldKey> = {
  problem: "problemAndGap", gap: "problemAndGap", literature: "framework", objectives: "objectives", design: "design", sampling: "participants",
  instruments: "instruments", ethics: "instruments", analysis: "analysis", results: "findings", conclusions: "conclusions", limitations: "limitations",
  implications: "recommendations", unexpected: "overview",
};

type Chunk = { ord: number; page: number | null; heading: string | null; text: string };
type Props = { s: DefenseSession; turns: DefenseTurn[]; chunkMap: Map<number, Chunk>; profile: StoredProfile | null; projectId: string; projectTitle: string };

const baseQuestion = (t: DefenseTurn) => (t.questionId ? QUESTION_BY_ID.get(t.questionId.split("#")[0]) : undefined);

export function StandardRoom({ s, turns, chunkMap, profile, projectId, projectTitle }: Props) {
  const current = turns.at(-1);
  const open = s.status === "IN_PROGRESS" && current ? current : null;
  const previous = open ? turns.slice(0, -1) : turns;
  const mainDone = turns.filter((t) => t.kind === "main" && t.outcome).length;
  const q = open ? baseQuestion(open) : undefined;
  const els = q ? elementsFor(q, s.strictness) : [];
  const awaitingCheck = !!open && open.outcome === "answered" && !open.selfCheck && open.kind !== "followup";
  const dontKnow = !!open && open.outcome === "dont_know";
  const sources = open && profile ? profile.fields[TOPIC_FIELD[open.category as Topic] ?? "overview"]?.sources.map((l) => Number(l.slice(1))) ?? [] : [];

  return (
    <div className="space-y-6">
      <div className="card flex flex-wrap items-center justify-between gap-4 p-4">
        <div className="flex items-center gap-3">
          {s.panelistIds.map((pid) => (
            <span key={pid} className={open && open.panelistId !== pid ? "opacity-40" : ""}>
              <PanelistAvatar id={pid as PanelistId} ring={open?.panelistId === pid} />
            </span>
          ))}
        </div>
        <div className="flex flex-wrap items-center gap-2 text-xs">
          <Badge tone="good">Standard Mode</Badge>
          <Badge>{DIFFICULTY[s.difficulty - 1].name}</Badge>
          <Badge>{STRICTNESS[s.strictness - 1].name}</Badge>
          <Badge tone="accent">Question {Math.min(mainDone + (open?.kind === "main" && !open.outcome ? 1 : 0), s.questionCount)} of {s.questionCount}</Badge>
          {s.status === "IN_PROGRESS" && (
            <form action={endSession.bind(null, s.id)}>
              <ConfirmButton label="End session" confirmText="End this session now? Your report will cover the questions answered so far." className="btn-ghost px-3 py-1 text-xs" />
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
          <p className="mt-2 text-sm text-muted">{mainDone} of {s.questionCount} questions responded to · {RESEARCH_TYPES[(s.researchType ?? "other") as keyof typeof RESEARCH_TYPES]} question set</p>
          <div className="mt-5 flex flex-wrap gap-2">
            <Link href={`/projects/${projectId}/reports/${s.id}`} className="btn">See your practice report <Icon name="arrow" className="h-4 w-4" /></Link>
            <Link href={`/projects/${projectId}/defend/${s.id}/review`} className="btn-ghost">Have a classmate or adviser review</Link>
            <Link href={`/projects/${projectId}/defend`} className="btn-ghost">Defend again</Link>
          </div>
        </section>
      )}

      {open && q && (
        <section className="card border-accent/30 p-6 sm:p-8">
          <div className="flex items-center gap-3">
            <PanelistAvatar id={open.panelistId as PanelistId} size="lg" />
            <div>
              <p className="font-medium">{panelist(open.panelistId).name}</p>
              <p className="text-xs text-muted">{open.kind === "followup" ? "Follow-up" : open.kind === "retry" ? "Second try" : TOPICS[open.category as Topic]}</p>
            </div>
          </div>
          <p className="font-display mt-6 text-2xl leading-snug sm:text-[1.7rem]">{open.question}</p>
          {open.reason && <p className="mt-3 text-xs text-muted">Why this question: {open.reason}</p>}
          {sources.length > 0 && (
            <div className="mt-2">
              <p className="text-xs text-muted">The part of your manuscript this is about:</p>
              <Sources ords={sources.slice(0, 3)} chunks={chunkMap} />
            </div>
          )}

          {(open.assists as { type: string; text: string }[]).map((a, i) => (
            <div key={i} className="mt-4 rounded-xl border border-border bg-background/60 p-3 text-sm">
              <span className="font-medium text-accent-2">Hint:</span> <span className="text-muted">{a.text}</span>
            </div>
          ))}

          {!open.outcome && (
            <>
              <div className="mt-4 flex flex-wrap gap-2">
                <ReadAloud text={open.question} pitch={VOICE_PITCH[open.panelistId as PanelistId] ?? 1} />
                {hintsAllowed(s.strictness, s.allowHints) && (open.assists as unknown[]).length === 0 && (
                  <form action={standardHintAction.bind(null, open.id)}><button className="btn-ghost px-3 py-1.5 text-sm">Hint</button></form>
                )}
              </div>
              <div className="mt-6 border-t border-border pt-6">
                <StandardAnswerForm key={open.id} action={standardRespond.bind(null, open.id)} turnId={open.id} followup={open.kind === "followup"} timeLimitSec={s.timeLimitSec} />
              </div>
            </>
          )}

          {awaitingCheck && (
            <div className="mt-6 space-y-5 border-t border-border pt-6">
              <div className="rounded-xl border border-border bg-background/50 p-3 text-sm">
                <p className="text-xs font-medium text-muted">Your answer</p>
                <p className="mt-1 whitespace-pre-line">{open.answer}</p>
              </div>
              <SelfCheckForm key={open.id} action={standardSelfCheck.bind(null, open.id)} elements={els.map((e) => ({ text: e.text, dim: DIM_LABEL[e.dim] }))} />
            </div>
          )}

          {dontKnow && (
            <div className="mt-6 space-y-4 border-t border-border pt-6">
              <div className="rounded-xl border border-accent/30 bg-accent/5 p-4 text-sm">
                <p className="font-medium text-accent-2">That’s fine. Here’s what a strong answer usually covers:</p>
                <ul className="mt-2 list-disc space-y-1 pl-5 text-muted">{els.map((e) => <li key={e.text}>{e.text}</li>)}</ul>
                <p className="mt-3 text-muted"><span className="text-foreground">Tip:</span> {q.hint}</p>
                <p className="mt-2 text-xs text-muted">General guidance from the question bank, not a model answer about your study. Check your manuscript for the specifics.</p>
              </div>
              <div className="flex flex-wrap gap-2">
                {open.kind === "main" && <form action={standardAfterDontKnow.bind(null, open.id, "retry")}><button className="btn">Try it again</button></form>}
                <form action={standardAfterDontKnow.bind(null, open.id, "move_on")}><button className="btn-ghost">Move on</button></form>
              </div>
            </div>
          )}
        </section>
      )}

      {previous.length > 0 && (
        <section className="space-y-3">
          <h2 className="text-sm font-medium uppercase tracking-wider text-muted">{s.status === "COMPLETED" ? "Your answers" : "Earlier in this session"}</h2>
          {previous.map((t) => {
            const bq = baseQuestion(t);
            const tEls = bq && t.kind !== "followup" ? elementsFor(bq, s.strictness) : [];
            const covered = (t.selfCheck as { covered: number[] } | null)?.covered ?? [];
            return (
              <details key={t.id} className="card group p-5" open={s.status === "COMPLETED"}>
                <summary className="flex cursor-pointer list-none items-start gap-3">
                  <PanelistAvatar id={t.panelistId as PanelistId} size="sm" />
                  <span className="min-w-0 flex-1">
                    <span className="block text-xs text-muted">#{t.ord} · {panelist(t.panelistId).name} · {t.kind === "followup" ? "follow-up" : t.kind === "retry" ? "second try" : TOPICS[t.category as Topic]}</span>
                    <span className="mt-1 block font-medium leading-snug">{t.question}</span>
                  </span>
                  {t.outcome === "skipped" ? <Badge>skipped</Badge> : t.outcome === "dont_know" ? <Badge tone="warn">didn’t know</Badge>
                    : tEls.length ? <Badge tone="accent">{covered.length}/{tEls.length} self-checked</Badge>
                    : t.kind === "followup" ? <Badge tone={covered.length ? "good" : "warn"}>{covered.length ? "covered" : "not covered"}</Badge> : null}
                </summary>
                <div className="mt-4 space-y-3 pl-11">
                  {t.reason && <p className="text-xs text-muted">Why this question: {t.reason}</p>}
                  <div className="rounded-xl border border-border bg-background/50 p-3 text-sm">
                    <p className="text-xs font-medium text-muted">Your answer</p>
                    <p className="mt-1 whitespace-pre-line">{t.answer ?? <span className="italic text-muted">{t.outcome === "skipped" ? "Skipped" : "No written answer"}</span>}</p>
                  </div>
                  {tEls.length > 0 && t.outcome === "answered" && (
                    <ul className="space-y-1 text-sm">
                      {tEls.map((e, i) => (
                        <li key={i} className="flex items-start gap-2">
                          {covered.includes(i) ? <Icon name="check" className="mt-0.5 h-4 w-4 shrink-0 text-emerald-300" /> : <span className="mt-1.5 h-2 w-2 shrink-0 rounded-full border border-amber-300" aria-label="not covered" />}
                          <span className={covered.includes(i) ? "" : "text-muted"}>{e.text}</span>
                        </li>
                      ))}
                    </ul>
                  )}
                </div>
              </details>
            );
          })}
        </section>
      )}

      {s.status === "COMPLETED" && (
        <form action={deleteSession.bind(null, s.id)} className="text-right">
          <ConfirmButton label="Delete this session" confirmText="Delete this session and its answers permanently?" className="btn-ghost text-xs text-muted" />
        </form>
      )}
      <p className="text-center text-xs text-muted">{projectTitle} · question bank {s.bankVersion}</p>
    </div>
  );
}
