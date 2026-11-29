import Link from "next/link";
import type { DefenseSession } from "@prisma/client";
import { MeterList, TrendLine } from "@/components/charts";
import { Badge, Icon, PageHeader } from "@/components/ui";
import { fmtDate } from "@/lib/format";
import { bandFor, confidenceGap } from "@/lib/readiness/score";
import type { StandardReport } from "@/lib/standard/score";
import { applicableTopics } from "@/lib/standard/engine";
import { RESEARCH_TYPES, TOPICS, type ResearchType } from "@/lib/standard/types";
import { startWeaknessSession } from "../../../defense-actions";

type Props = { s: DefenseSession; r: StandardReport; projectId: string; history: { sessionId: string; startedAt: Date; overall: number }[] };

export function StandardReportView({ s, r, projectId, history }: Props) {
  const c = r.completion;
  const rt = (s.researchType ?? "other") as ResearchType;
  const notPracticed = applicableTopics(rt).filter((t) => !r.topics.some((x) => x.topic === t));
  const gap = r.self.overall !== null ? confidenceGap(s.confidence, r.self.overall) : null;
  const weak = r.weakTopics.map((t) => ({ topic: t, missed: r.questions.filter((q) => q.topic === t).flatMap((q) => q.missed) }));

  return (
    <div className="space-y-8">
      <div>
        <Link href={`/projects/${projectId}/defend/${s.id}`} className="text-sm text-muted hover:text-foreground">← Session</Link>
        <PageHeader eyebrow={`Practice report · ${fmtDate(s.startedAt)}${s.focus.length ? " · weak-topic drill" : ""}`} title="How did your practice go?" />
        <p className="-mt-4 text-sm text-muted">
          <Badge tone="good">Standard Mode</Badge> <span className="ml-1">Rule-based questions for {RESEARCH_TYPES[rt].toLowerCase()} research. Scores come from checklists, never from automatic reading of your answers.</span>
        </p>
      </div>

      <section className="grid gap-4 md:grid-cols-3">
        <div className="card">
          <h2 className="text-sm font-medium text-muted">Practice completion</h2>
          <p className="mt-2 text-4xl font-semibold">{c.answered}<span className="ml-1 text-lg font-normal text-muted">/ {c.planned} answered</span></p>
          <ul className="mt-3 space-y-0.5 text-sm text-muted">
            <li>{c.followups} follow-up{c.followups === 1 ? "" : "s"} · {c.hints} hint{c.hints === 1 ? "" : "s"} used</li>
            <li>{c.dontKnow} “I don’t know” · {c.skipped} skipped</li>
          </ul>
          <p className="mt-3 text-xs text-muted">Practice metrics: they show effort and coverage, not whether answers were correct.</p>
        </div>
        <div className="card">
          <h2 className="text-sm font-medium text-muted">Self-assessed score</h2>
          {r.self.overall === null ? (
            <p className="mt-2 text-sm text-muted">Not assessed: no answers were self-checked.</p>
          ) : (
            <>
              <p className="mt-2 text-4xl font-semibold">{r.self.overall}<span className="ml-1 text-lg font-normal text-muted">/100</span></p>
              <div className="mt-2"><Badge tone="accent">{bandFor(r.self.overall).label} (self-assessed)</Badge></div>
            </>
          )}
          <p className="mt-3 text-xs text-muted">Share of the expected answer elements you ticked as covered. Items recovered in a follow-up or second try count half.</p>
        </div>
        <div className="card">
          <h2 className="text-sm font-medium text-muted">Reviewer-assessed score</h2>
          {r.reviewer ? (
            <>
              <p className="mt-2 text-4xl font-semibold">{r.reviewer.overall ?? "—"}<span className="ml-1 text-lg font-normal text-muted">/100</span></p>
              <p className="mt-2 text-sm text-muted">By {r.reviewer.name} · {r.reviewer.reviewed} answer{r.reviewer.reviewed === 1 ? "" : "s"} reviewed</p>
            </>
          ) : (
            <>
              <p className="mt-2 text-sm text-muted">Not assessed.</p>
              <Link href={`/projects/${projectId}/defend/${s.id}/review`} className="btn-ghost mt-3 text-sm">Ask a classmate or adviser to review</Link>
            </>
          )}
          <p className="mt-3 text-xs text-muted">A second person’s checklist, kept separate from yours.</p>
        </div>
      </section>

      {weak.length > 0 && (
        <section className="card border-accent/30">
          <div className="flex flex-wrap items-start justify-between gap-4">
            <div>
              <p className="text-xs font-medium uppercase tracking-[0.2em] text-accent">Your practice plan</p>
              <h2 className="font-display mt-1 text-2xl font-semibold">Where to focus next</h2>
              <p className="mt-1 text-sm text-muted">Topics where you covered the least, and the points you left out.</p>
            </div>
            <form action={startWeaknessSession.bind(null, s.id)}>
              <button className="btn"><Icon name="spark" className="h-4 w-4" /> Practice these topics (3 questions)</button>
            </form>
          </div>
          <ol className="mt-6 grid gap-4 lg:grid-cols-3">
            {weak.map((w, i) => (
              <li key={w.topic} className="rounded-xl border border-border bg-background/50 p-4">
                <span className="font-mono text-xs text-accent-2">Priority {i + 1}</span>
                <h3 className="mt-1 font-medium">{TOPICS[w.topic]}</h3>
                {w.missed.length > 0 && <ul className="mt-2 list-disc space-y-1 pl-5 text-sm text-muted">{w.missed.slice(0, 4).map((m) => <li key={m}>{m}</li>)}</ul>}
              </li>
            ))}
          </ol>
        </section>
      )}

      <section className="grid gap-4 lg:grid-cols-2">
        <div className="card">
          <h2 className="font-medium">By skill (self-assessed)</h2>
          <div className="mt-5">
            <MeterList caption="Self-assessed score by skill" rows={r.self.dims.map((d) => ({ label: d.label, value: d.score, note: "Not assessed: no question in this session checked it" }))} />
          </div>
        </div>
        {r.reviewer ? (
          <div className="card">
            <h2 className="font-medium">By skill (reviewer: {r.reviewer.name})</h2>
            <div className="mt-5">
              <MeterList caption="Reviewer score by skill" rows={r.reviewer.dims.map((d) => ({ label: d.label, value: d.score, note: "Not assessed" }))} />
            </div>
          </div>
        ) : (
          <div className="card">
            <h2 className="font-medium">Confidence vs. self-assessment</h2>
            {gap ? (
              <p className="mt-3 text-sm text-muted">
                You rated your preparedness {gap.felt}/100 before starting; your checklist came to {r.self.overall}/100.{" "}
                {gap.kind === "aligned" ? "They line up." : gap.kind === "over" ? "You felt more prepared than your checklist showed." : "Your checklist came out higher than you expected."}
              </p>
            ) : <p className="mt-3 text-sm text-muted">Not assessed: no confidence rating or no self-checked answers.</p>}
          </div>
        )}
      </section>

      <section className="card">
        <h2 className="font-medium">Topic coverage</h2>
        <p className="text-xs text-muted">{r.topics.length} of {applicableTopics(rt).length} topics practiced in this session.</p>
        <ul className="mt-4 divide-y divide-border text-sm">
          {r.topics.map((t) => (
            <li key={t.topic} className="flex justify-between gap-3 py-2">
              <span>{t.label}</span>
              <span className="text-muted">{t.self === null ? "skipped" : `${t.self}% self-checked`}</span>
            </li>
          ))}
        </ul>
        {notPracticed.length > 0 && (
          <p className="mt-4 text-sm text-muted">Not practiced yet: {notPracticed.map((t) => TOPICS[t]).join(", ")}.</p>
        )}
      </section>

      <section className="space-y-3">
        <h2 className="text-sm font-medium uppercase tracking-wider text-muted">Question by question</h2>
        {r.questions.map((q) => (
          <div key={q.ord} className="card p-4">
            <div className="flex flex-wrap items-start justify-between gap-2">
              <p className="font-medium leading-snug">#{q.ord} {q.text}</p>
              <span className="flex gap-1.5">
                {q.outcome === "skipped" ? <Badge>skipped</Badge> : q.outcome === "dont_know" ? <Badge tone="warn">didn’t know</Badge> : <Badge tone="accent">self {q.self}%</Badge>}
                {q.reviewer !== null && <Badge tone="good">reviewer {q.reviewer}%</Badge>}
              </span>
            </div>
            {q.missed.length > 0 && q.outcome !== "skipped" && <p className="mt-2 text-sm text-muted">Not covered: {q.missed.join("; ")}</p>}
            {q.reviewerComment && <p className="mt-2 text-sm"><span className="text-muted">Reviewer:</span> {q.reviewerComment}</p>}
          </div>
        ))}
      </section>

      {history.length > 1 && (
        <section className="card">
          <h2 className="font-medium">Self-assessed score across Standard sessions</h2>
          <p className="text-xs text-muted">Only Standard sessions: AI-Enhanced scores come from different evidence and aren’t mixed in.</p>
          <div className="mt-4">
            <TrendLine caption="Self-assessed score across Standard sessions, 0 to 100" points={history.map((h) => ({ label: fmtDate(h.startedAt), value: h.overall, current: h.sessionId === s.id }))} />
          </div>
        </section>
      )}

      <section className="text-xs leading-relaxed text-muted">
        <h2 className="mb-1 font-medium text-foreground">About this report</h2>
        Standard Mode can’t understand free-form answers, and doesn’t pretend to. Each question has a list of elements a complete answer usually includes
        (from the built-in question bank, version {r.bankVersion}). You ticked the ones you covered; a reviewer can do the same independently. Scores are
        the share of elements ticked (scoring {r.scoringVersion}). They measure coverage of expected points, not correctness, and don’t predict your real
        panel’s decision.
      </section>
    </div>
  );
}
