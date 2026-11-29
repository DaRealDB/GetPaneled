import Link from "next/link";
import { notFound } from "next/navigation";
import { Meter, MeterList, TrendLine } from "@/components/charts";
import { Badge, Icon, PageHeader } from "@/components/ui";
import { requireUser } from "@/lib/auth";
import { requireOwnedSession } from "@/lib/authz";
import { db } from "@/lib/db";
import { fmtDate, readable } from "@/lib/format";
import { buildReport, type ReportData } from "@/lib/readiness/report";
import { bandFor, confidenceGap, MIN_ANSWERS_FOR_CONFIDENT_SCORE, READINESS_DIMENSIONS } from "@/lib/readiness/score";
import { startWeaknessSession } from "../../../defense-actions";
import { StandardReportView } from "./standard-report";
import type { StandardReport } from "@/lib/standard/score";

const BAND_TONE = { "Highly Prepared": "good", "Defense Ready": "good", "Nearly Ready": "accent", "Needs More Preparation": "warn", "Early Preparation": "warn" } as const;

function sectionLabel(s: { page: number | null; heading: string | null; ord: number }) {
  return [s.heading, s.page ? `p. ${s.page}` : null].filter(Boolean).join(" · ") || `Part ${s.ord}`;
}

export default async function ReportPage({ params }: { params: Promise<{ id: string; sessionId: string }> }) {
  const user = await requireUser();
  const { id, sessionId } = await params;
  const session = await requireOwnedSession(user.id, sessionId);
  if (session.projectId !== id) notFound();
  if (session.status !== "COMPLETED") notFound();
  const report = (await db.readinessReport.findUnique({ where: { sessionId } })) ?? (await buildReport(sessionId));
  if (!report) notFound();
  if (report.mode === "standard") {
    const hist = await db.readinessReport.findMany({
      where: { mode: "standard", overall: { not: null }, session: { projectId: id, status: "COMPLETED" } },
      include: { session: { select: { startedAt: true } } }, orderBy: { session: { startedAt: "asc" } },
    });
    return <StandardReportView s={session} r={report.data as unknown as StandardReport} projectId={id}
      history={hist.map((h) => ({ sessionId: h.sessionId, startedAt: h.session.startedAt, overall: h.overall! }))} />;
  }
  const data = report.data as unknown as ReportData;
  const r = data.result;

  // Backfill reports for completed sessions that predate reporting (scoring is pure and cheap).
  const missing = await db.defenseSession.findMany({ where: { projectId: id, status: "COMPLETED", report: null }, select: { id: true } });
  for (const m of missing) await buildReport(m.id);
  const history = await db.readinessReport.findMany({
    where: { session: { projectId: id, status: "COMPLETED" }, overall: { not: null }, mode: "ai" },
    include: { session: { select: { startedAt: true, focus: true } } },
    orderBy: { session: { startedAt: "asc" } },
  });
  const idx = history.findIndex((h) => h.sessionId === sessionId);
  const previous = idx > 0 ? history[idx - 1] : null;
  const prevData = previous?.data as unknown as ReportData | undefined;
  const gap = confidenceGap(session.confidence, r.overall);
  const band = r.overall !== null ? bandFor(r.overall) : null;
  const unassessed = r.dimensions.filter((d) => d.score === null);
  const chunks = new Map((await db.documentChunk.findMany({ where: { manuscriptId: session.manuscriptId }, select: { ord: true, page: true, heading: true } })).map((c) => [c.ord, c]));
  const r2 = (t: string) => readable(t, chunks);
  const delta = previous?.overall != null && r.overall !== null ? r.overall - previous.overall : null;

  return (
    <div className="space-y-8">
      <div>
        <Link href={`/projects/${id}/defend/${sessionId}`} className="text-sm text-muted hover:text-foreground">← Session transcript</Link>
        <PageHeader eyebrow={`Readiness report · ${fmtDate(session.startedAt)}${session.focus.length ? " · weakness practice" : ""}`} title="How ready are you?" />
        <p className="-mt-4 text-sm text-muted"><Badge tone="accent">AI-Enhanced</Badge> <span className="ml-1">Answers evaluated by {session.aiModel ? `${session.aiProvider} ${session.aiModel}` : "the AI provider"} against the shared rubric. Model-generated: it can be wrong.</span></p>
      </div>

      <section className="grid gap-4 lg:grid-cols-[1.3fr_1fr]">
        <div className="card">
          {r.overall === null ? (
            <p className="text-muted">No answers were evaluated in this session, so there is no readiness estimate.</p>
          ) : (
            <>
              <div className="flex flex-wrap items-end gap-x-4 gap-y-2">
                <p className="text-7xl font-semibold leading-none tracking-tight">{r.overall}<span className="ml-1 text-2xl font-normal text-muted">/100</span></p>
                <div className="pb-1">
                  <Badge tone={BAND_TONE[band!.label]}><Icon name="gauge" className="h-3.5 w-3.5" /> {band!.label}</Badge>
                  {delta !== null && (
                    <p className="mt-1.5 text-sm text-muted">
                      <span className="font-medium text-foreground">{delta > 0 ? `+${delta}` : delta}</span> vs previous session
                    </p>
                  )}
                </div>
              </div>
              <div className="mt-5"><Meter value={r.overall} label={`Overall readiness ${r.overall} of 100`} thick /></div>
              <p className="mt-4 text-sm text-muted">{band!.note}</p>
            </>
          )}
          {r.lowEvidence && (
            <p className="mt-4 flex items-start gap-2 rounded-lg border border-amber-400/30 bg-amber-400/5 p-3 text-xs text-amber-200">
              <Icon name="alert" className="mt-0.5 h-4 w-4 shrink-0" />
              Based on only {r.answersEvaluated} evaluated answer{r.answersEvaluated === 1 ? "" : "s"}. Treat it as a rough signal; {MIN_ANSWERS_FOR_CONFIDENT_SCORE}+ gives a steadier estimate.
            </p>
          )}
          <p className="mt-4 text-xs text-muted">A practice estimate from this simulation, not a prediction or guarantee of your real panel’s decision.</p>
        </div>

        <div className="card">
          <h2 className="font-medium">Confidence vs. readiness</h2>
          <p className="text-xs text-muted">How prepared you said you felt, next to how the session went.</p>
          {gap ? (
            <>
              <div className="mt-5 space-y-4">
                {[["You felt", gap.felt], ["Assessed", r.overall!]].map(([l, v]) => (
                  <div key={l as string} className="grid grid-cols-[5.5rem_1fr_2.5rem] items-center gap-3 text-sm">
                    <span className="text-muted">{l}</span>
                    <Meter value={v as number} label={`${l}: ${v} of 100`} />
                    <span className="text-right font-semibold">{v}</span>
                  </div>
                ))}
              </div>
              <p className="mt-5 text-sm leading-relaxed text-muted">
                {gap.kind === "aligned"
                  ? "Your sense of readiness matches your performance. That’s a useful skill in itself."
                  : gap.kind === "over"
                    ? "You felt more prepared than this session showed. That’s common, and the plan below shows where to focus."
                    : "You performed better than you expected. You may be more prepared than you think."}
              </p>
              <p className="mt-2 text-xs text-muted/80">Self-reported confidence isn’t measured by the AI and isn’t part of the score.</p>
            </>
          ) : (
            <p className="mt-5 text-sm text-muted">No confidence rating was recorded for this session.</p>
          )}
        </div>
      </section>

      {data.plan.length > 0 && (
        <section className="card border-accent/30">
          <div className="flex flex-wrap items-start justify-between gap-4">
            <div>
              <p className="text-xs font-medium uppercase tracking-[0.2em] text-accent">Your practice plan</p>
              <h2 className="font-display mt-1 text-2xl font-semibold">Where to focus next</h2>
              <p className="mt-1 text-sm text-muted">Each priority comes from your answers in this session.</p>
            </div>
            <form action={startWeaknessSession.bind(null, sessionId)}>
              <button className="btn"><Icon name="spark" className="h-4 w-4" /> Weakness Hunter: 3-question drill</button>
            </form>
          </div>
          <ol className="mt-6 grid gap-4 lg:grid-cols-3">
            {data.plan.map((p, i) => (
              <li key={p.key} className="rounded-xl border border-border bg-background/50 p-4">
                <div className="flex items-center justify-between">
                  <span className="font-mono text-xs text-accent-2">Priority {i + 1}</span>
                  <span className="text-sm font-semibold">{p.score}</span>
                </div>
                <h3 className="mt-1 font-medium">{p.label}</h3>
                {p.reason && <p className="mt-2 text-sm leading-relaxed text-muted">{r2(p.reason)}</p>}
                {p.practice.length > 0 && (
                  <div className="mt-3">
                    <p className="text-xs font-medium text-muted">Practice</p>
                    <ul className="mt-1 space-y-1 text-sm italic">{p.practice.map((q) => <li key={q}>“{r2(q)}”</li>)}</ul>
                  </div>
                )}
                {p.sections.length > 0 && (
                  <p className="mt-3 text-xs text-muted">Review: {p.sections.map(sectionLabel).join("; ")}</p>
                )}
              </li>
            ))}
          </ol>
        </section>
      )}

      <section className="card">
        <div className="flex flex-wrap items-baseline justify-between gap-2">
          <h2 className="font-display text-2xl font-semibold">Assessed dimensions</h2>
          <p className="text-xs text-muted">Weight shows how much each area counts{prevData ? "; ▲/▼ is the change since your previous session" : ""}.</p>
        </div>
        <div className="mt-6">
          <MeterList
            caption="Readiness by dimension"
            rows={r.dimensions.map((d) => ({
              label: d.label,
              value: d.score,
              meta: `weight ${d.weight}%${prevData ? (() => { const p = prevData.result.dimensions.find((x) => x.key === d.key)?.score; return p != null && d.score !== null && p !== d.score ? ` · ${d.score > p ? "▲" : "▼"}${Math.abs(d.score - p)}` : ""; })() : ""}`,
              note: d.key === "presentation" ? "Not assessed: no Presentation Studio review before this session" : "Not assessed: no questions in this area",
            }))}
          />
        </div>
        {unassessed.length > 0 && r.overall !== null && (
          <p className="mt-4 text-xs text-muted">
            {unassessed.map((d) => d.label).join(", ")} {unassessed.length === 1 ? "was" : "were"} not assessed. The overall score uses the
            remaining {r.assessedWeight}% of the weights, rescaled to 100. Nothing is counted as zero.
          </p>
        )}
        <details className="mt-4 text-xs text-muted">
          <summary className="cursor-pointer hover:text-foreground">How each dimension is calculated</summary>
          <ul className="mt-2 list-disc space-y-1 pl-5">
            {Object.values(READINESS_DIMENSIONS).map((d) => <li key={d.label}><span className="text-foreground">{d.label}</span>: {d.why}. Rubric 1–5 rescaled to 0–100.</li>)}
          </ul>
          <p className="mt-2">Scoring version {report.scoringVersion}, rubric {report.rubricVersion}.</p>
        </details>
      </section>

      <section className="grid gap-4 lg:grid-cols-2">
        <div className="card">
          <h2 className="font-medium">Strongest areas</h2>
          {data.strongest.length ? (
            <ul className="mt-3 space-y-2 text-sm">{data.strongest.map((k) => <li key={k} className="flex items-center gap-2"><Icon name="check" className="h-4 w-4 text-emerald-300" />{READINESS_DIMENSIONS[k].label}</li>)}</ul>
          ) : <p className="mt-3 text-sm text-muted">No dimension reached 70 yet. Keep practicing; this list will fill in.</p>}
          <h2 className="mt-6 font-medium">Questions you struggled with</h2>
          {data.struggled.length ? (
            <ul className="mt-3 space-y-2 text-sm">
              {data.struggled.map((q) => (
                <li key={q.ord}>
                  <Link href={`/projects/${id}/defend/${sessionId}`} className="hover:text-accent-2">#{q.ord} {q.question}</Link>
                  <span className="ml-2 text-xs text-muted">{q.avg}/5</span>
                </li>
              ))}
            </ul>
          ) : <p className="mt-3 text-sm text-muted">None scored below 3/5 on average.</p>}
        </div>
        <div className="card">
          <h2 className="font-medium">Answers that conflicted with your manuscript</h2>
          {data.unsupported.length ? (
            <ul className="mt-3 space-y-3 text-sm">{data.unsupported.map((u) => <li key={u.ord}><p className="font-medium">#{u.ord} {u.question}</p><p className="mt-1 text-muted">{r2(u.note)}</p></li>)}</ul>
          ) : <p className="mt-3 text-sm text-muted">No conflicts were found.</p>}
          <h2 className="mt-6 font-medium">Manuscript sections to review</h2>
          {data.sectionsToReview.length ? (
            <ul className="mt-3 flex flex-wrap gap-2">{data.sectionsToReview.map((s) => <li key={s.ord}><Badge tone="accent"><Icon name="doc" className="h-3 w-3" />{sectionLabel(s)}</Badge></li>)}</ul>
          ) : <p className="mt-3 text-sm text-muted">Nothing flagged.</p>}
        </div>
      </section>

      {data.unpracticed.length > 0 && (
        <section className="card">
          <h2 className="font-medium">Likely questions you haven’t practiced yet</h2>
          <p className="text-xs text-muted">From your research profile, in categories this session didn’t cover.</p>
          <ul className="mt-4 grid gap-3 md:grid-cols-2">
            {data.unpracticed.map((q) => <li key={q.question} className="rounded-xl border border-border bg-background/50 p-3 text-sm"><Badge>{q.category}</Badge><p className="mt-2">{q.question}</p></li>)}
          </ul>
        </section>
      )}

      {history.length > 1 && (
        <section className="card">
          <h2 className="font-medium">Overall readiness across sessions</h2>
          <p className="text-xs text-muted">{history.length} completed sessions on this project</p>
          <div className="mt-4">
            <TrendLine caption="Overall readiness across sessions, 0 to 100" points={history.map((h) => ({ label: fmtDate(h.session.startedAt), value: h.overall!, current: h.sessionId === sessionId }))} />
          </div>
        </section>
      )}

      <section className="text-xs leading-relaxed text-muted">
        <h2 className="mb-1 font-medium text-foreground">About this assessment</h2>
        Scores come from AI evaluation of your typed answers against a fixed rubric, combined with fixed weights. AI evaluation can
        be wrong, especially when the manuscript text was hard to extract. Readiness bands are product guidance, not validated
        academic standards. Your real panel, institution, and adviser decide what a successful defense looks like.
        {data.unanswered > 0 && ` ${data.unanswered} question${data.unanswered === 1 ? " was" : "s were"} left unanswered and not scored.`}
      </section>
    </div>
  );
}
