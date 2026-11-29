import Link from "next/link";
import { isRunning, isStale } from "@/lib/jobs";
import { AutoRefresh } from "@/components/auto-refresh";
import { TrendLine } from "@/components/charts";
import { bandFor } from "@/lib/readiness/score";
import { buildReport } from "@/lib/readiness/report";
import { presentationScore, type PresentationAnalysis } from "@/lib/presentation/analysis-schema";
import { Badge, Icon, PageHeader, Stepper } from "@/components/ui";
import { requireUser } from "@/lib/auth";
import { requireOwnedProject } from "@/lib/authz";
import { db } from "@/lib/db";
import { fmtDate, fmtDateTime } from "@/lib/format";
import { DIFFICULTY, STRICTNESS } from "@/lib/defense/rubric";
import { projectJourney } from "@/lib/journey";
import type { StoredProfile } from "@/lib/manuscript/profile-schema";
import { analyzeWithAI, deleteManuscript, deleteProject, renameProject, retryAnalysis, setArchived, uploadManuscript } from "../actions";
import { aiIdentity } from "@/lib/ai/provider";
import { effectiveMode } from "@/lib/mode";
import { ConfirmButton, RenameForm, UploadForm } from "../forms";

const STAGES = ["Extracting text", "Matching sections", "Building research profile with AI"];

export default async function ProjectPage({ params }: { params: Promise<{ id: string }> }) {
  const user = await requireUser();
  const project = await requireOwnedProject(user.id, (await params).id);
  const mode = effectiveMode(user.mode);
  const manuscripts = await db.manuscript.findMany({
    where: { projectId: project.id },
    orderBy: { createdAt: "desc" },
    include: { profile: true },
  });
  const current = manuscripts[0] ?? null;
  const profile = current?.profile ?? null;
  const data = profile?.data as StoredProfile | undefined;
  const stale = !!current && isStale(current);
  const busy = !!current && isRunning(current.status) && !stale;
  // Backfill reports for completed sessions that predate reporting (pure scoring, cheap).
  for (const m of await db.defenseSession.findMany({ where: { projectId: project.id, status: "COMPLETED", report: null }, select: { id: true } }))
    await buildReport(m.id);
  const sessions = await db.defenseSession.findMany({
    where: { projectId: project.id },
    orderBy: { startedAt: "desc" },
    include: { _count: { select: { turns: { where: { answer: { not: null } } } } }, report: { select: { overall: true } } },
  });
  const presentation = await db.presentation.findFirst({ where: { projectId: project.id }, orderBy: { createdAt: "desc" }, select: { status: true, analysis: true } });
  const presScore = presentation?.analysis ? presentationScore(presentation.analysis as unknown as PresentationAnalysis) : null;
  // Standard (self-assessed) and AI scores come from different evidence, so they never share a trend line.
  const scored = sessions.filter((x) => x.report?.overall != null && x.mode === mode).reverse(); // oldest → newest
  const latest = scored.at(-1);
  const completed = sessions.filter((x) => x.status === "COMPLETED").length;
  const openSession = sessions.find((x) => x.status === "IN_PROGRESS");

  return (
    <div className="space-y-8">
      <AutoRefresh active={busy} />
      <div>
        <Link href="/dashboard" className="text-sm text-muted hover:text-foreground">← All projects</Link>
        <PageHeader eyebrow={`${project.defenseType.toLowerCase()} defense${project.archivedAt ? " · archived" : ""}`} title={project.title} />
        <Stepper
          steps={projectJourney(current, profile, completed, presentation?.status === "READY").map((s) => {
            const base = `/projects/${project.id}`;
            const href = { Upload: "#manuscript", Analyze: "#manuscript", Verify: profile ? `${base}/profile` : undefined, Present: profile?.confirmedAt ? `${base}/presentation` : undefined,
              Defend: profile?.confirmedAt ? `${base}/defend` : undefined, Report: latest ? `${base}/reports/${latest.id}` : undefined }[s.label];
            return { ...s, href };
          })}
        />
      </div>

      {profile?.confirmedAt && (
        <section className="card fade-up relative overflow-hidden border-accent/40">
          <div className="grid-bg pointer-events-none absolute inset-0" aria-hidden />
          <div className="relative flex flex-wrap items-center justify-between gap-4">
            <div>
              <p className="text-xs font-medium uppercase tracking-[0.2em] text-accent">The panel is ready</p>
              <h2 className="font-display mt-1 text-2xl font-semibold">{openSession ? "Your defense is in progress" : completed ? "Ready for another round?" : "Face your first panel"}</h2>
              <p className="mt-1 text-sm text-muted">Questions are drawn from your verified profile and cite your manuscript.</p>
            </div>
            <Link href={openSession ? `/projects/${project.id}/defend/${openSession.id}` : `/projects/${project.id}/defend`} className="btn px-6 py-3">
              {openSession ? "Resume defense" : "Start a defense"} <Icon name="arrow" className="h-4 w-4" />
            </Link>
          </div>
        </section>
      )}

      {profile?.confirmedAt && (
        <section className="card flex flex-wrap items-center justify-between gap-4">
          <div className="flex items-center gap-4">
            <span className="flex h-11 w-11 items-center justify-center rounded-xl bg-accent/15 text-accent-2"><Icon name="users" /></span>
            <div>
              <h2 className="font-medium">Presentation Studio <span className="text-sm font-normal text-muted">(optional)</span></h2>
              <p className="text-sm text-muted">
                {presentation?.status === "READY"
                  ? `Reviewed${presScore !== null ? ` · ${presScore}/100` : ""}. The panel can now question what you presented.`
                  : presentation && isRunning(presentation.status)
                    ? "Review in progress…"
                    : "Upload slides and record a run-through to check them against your manuscript."}
              </p>
            </div>
          </div>
          <Link href={`/projects/${project.id}/presentation`} className="btn-ghost">{presentation ? "Open studio" : "Add a presentation"} <Icon name="arrow" className="h-4 w-4" /></Link>
        </section>
      )}

      {latest && (
        <section className="card">
          <div className="flex flex-wrap items-start justify-between gap-6">
            <div>
              <h2 className="text-lg font-medium">{mode === "ai" ? "Readiness (AI-evaluated)" : "Practice score (self-assessed)"}</h2>
              <p className="mt-3 text-5xl font-semibold leading-none">{latest.report!.overall}<span className="ml-1 text-lg font-normal text-muted">/100</span></p>
              <div className="mt-2"><Badge tone="accent"><Icon name="gauge" className="h-3.5 w-3.5" /> {bandFor(latest.report!.overall!).label}{mode === "standard" ? " (self-assessed)" : ""}</Badge></div>
              <Link href={`/projects/${project.id}/reports/${latest.id}`} className="mt-4 inline-flex items-center gap-1 text-sm text-accent-2 hover:underline">
                Latest report <Icon name="arrow" className="h-3.5 w-3.5" />
              </Link>
            </div>
            {scored.length > 1 && (
              <div className="min-w-0 flex-1 sm:max-w-md">
                <TrendLine caption="Overall readiness across sessions, 0 to 100" points={scored.map((x) => ({ label: fmtDate(x.startedAt), value: x.report!.overall! }))} />
              </div>
            )}
          </div>
          <p className="mt-4 text-xs text-muted">
            {mode === "ai" ? "AI evaluation of your answers against a fixed rubric." : "From your own checklist after each answer, not a judgment of your answers."} Practice estimate, not a prediction of your real defense.
            {sessions.some((x) => x.report?.overall != null && x.mode !== mode) && " Sessions from the other mode are in the history below."}
          </p>
        </section>
      )}

      {sessions.length > 0 && (
        <section className="card">
          <h2 className="text-lg font-medium">Session history</h2>
          <ul className="mt-4 divide-y divide-border rounded-xl border border-border">
            {sessions.map((x) => (
              <li key={x.id}>
                <Link href={`/projects/${project.id}/defend/${x.id}`} className="flex flex-wrap items-center justify-between gap-2 p-4 hover:bg-surface-2/50">
                  <span>
                    <span className="block text-sm font-medium">{fmtDateTime(x.startedAt)}</span>
                    <span className="text-xs text-muted">
                      {DIFFICULTY[x.difficulty - 1]?.name} questions · {STRICTNESS[x.strictness - 1]?.name.toLowerCase()} panel · {x._count.turns} answered · {x.panelistIds.length} panelist{x.panelistIds.length > 1 ? "s" : ""}
                    </span>
                  </span>
                  <span className="flex items-center gap-2">
                    {x.report?.overall != null && <span className="text-sm font-semibold">{x.report.overall}</span>}
                    <Badge>{x.mode === "ai" ? "AI-Enhanced" : "Standard"}</Badge>
                    {x.focus.length > 0 && <Badge>weakness drill</Badge>}
                    <Badge tone={x.status === "COMPLETED" ? "good" : "accent"}>{x.status === "COMPLETED" ? (x.endedEarly ? "ended early" : "completed") : "in progress"}</Badge>
                  </span>
                </Link>
              </li>
            ))}
          </ul>
        </section>
      )}

      {busy && current && (
        <section className="card fade-up relative overflow-hidden">
          <div className="shimmer absolute inset-x-0 top-0 h-0.5" aria-hidden />
          <div className="flex items-center gap-4">
            <span className="flex h-12 w-12 items-center justify-center rounded-xl bg-accent/15 text-accent-2"><Icon name="spark" className="h-6 w-6 animate-spin [animation-duration:3s]" /></span>
            <div>
              <h2 className="font-medium">Reading your manuscript…</h2>
              <p className="text-sm text-muted">{current.stage?.includes("AI") ? "AI analysis usually takes 1–4 minutes." : "This takes a few seconds."} You can leave this page; we’ll keep working.</p>
            </div>
          </div>
          <ol className="mt-5 space-y-2 text-sm" aria-live="polite">
            {STAGES.filter((s) => current.stage?.includes("AI") || !s.includes("AI")).map((s, i, list) => {
              const at = list.indexOf(current.stage ?? "");
              const state = at > i ? "done" : at === i ? "now" : "todo";
              return (
                <li key={s} className={`flex items-center gap-2 ${state === "todo" ? "text-muted" : ""}`}>
                  {state === "done" ? <Icon name="check" className="h-4 w-4 text-emerald-300" /> : <span className={`h-2 w-2 rounded-full ${state === "now" ? "animate-pulse bg-accent" : "bg-border"}`} />}
                  {s}
                </li>
              );
            })}
          </ol>
        </section>
      )}

      {(current?.status === "FAILED" || stale) && (
        <section className="card border-danger/40">
          <div className="flex items-start gap-3">
            <Icon name="alert" className="mt-0.5 h-5 w-5 shrink-0 text-danger" />
            <div className="flex-1">
              <h2 className="font-medium">Analysis didn’t finish</h2>
              <p className="mt-1 text-sm text-muted">{stale ? "The analysis was interrupted (for example, the server restarted)." : current!.errorMessage ?? "Something went wrong."}</p>
            </div>
            <form action={retryAnalysis.bind(null, current!.id)}><button className="btn-ghost text-sm">Try again</button></form>
          </div>
        </section>
      )}

      {current?.status === "READY" && current.errorMessage && (
        <section className="card border-amber-400/40">
          <div className="flex flex-wrap items-start gap-3">
            <Icon name="alert" className="mt-0.5 h-5 w-5 shrink-0 text-amber-300" />
            <p className="flex-1 text-sm text-muted">{current.errorMessage}</p>
            {mode === "ai" && <form action={analyzeWithAI.bind(null, current.id)}><button className="btn-ghost text-sm">Retry AI analysis</button></form>}
          </div>
        </section>
      )}

      {current?.status === "READY" && data && (
        <section className="card fade-up relative overflow-hidden">
          <div className="absolute -right-16 -top-16 h-48 w-48 rounded-full bg-accent/15 blur-3xl" aria-hidden />
          <div className="relative flex flex-wrap items-start justify-between gap-4">
            <div className="max-w-2xl">
              <div className="flex flex-wrap items-center gap-2">
                <h2 className="font-display text-2xl font-semibold">Research profile</h2>
                {profile?.confirmedAt ? <Badge tone="good"><Icon name="check" className="h-3 w-3" /> Verified by you</Badge> : <Badge tone="warn">Needs your review</Badge>}
                {current.lowText && <Badge tone="bad">Low text quality</Badge>}
                <Badge>{data.source === "headings" ? "Built from section headings" : "AI-generated"}</Badge>
              </div>
              <p className="mt-3 leading-relaxed text-muted">{data.fields.overview.value}</p>
            </div>
          </div>
          <div className="relative mt-6 grid grid-cols-3 gap-3">
            {[
              [Object.values(data.fields).filter((f) => f.basis !== "not_found").length + "/" + Object.keys(data.fields).length, "sections found"],
              ...(data.source === "headings"
                ? [[data.researchType ? data.researchType.replace("other", "type not set") : "—", "research type"], [data.fields.findings.basis === "not_found" ? "no" : "yes", "results section found"]]
                : [[data.issues.length, "potential issues"], [data.likelyQuestions.length, "likely questions"]]),
            ].map(([v, l]) => (
              <div key={String(l)} className="rounded-xl border border-border bg-background/50 p-3">
                <p className="font-display text-2xl font-semibold">{v}</p>
                <p className="text-xs text-muted">{l}</p>
              </div>
            ))}
          </div>
          <div className="relative mt-6 flex flex-wrap items-center gap-3">
            <Link href={`/projects/${project.id}/profile`} className="btn">
              {profile?.confirmedAt ? "View profile" : "Review & verify profile"} <Icon name="arrow" className="h-4 w-4" />
            </Link>
            {mode === "ai" && (
              <form action={analyzeWithAI.bind(null, current.id)}
                title={`Sends the manuscript text to ${aiIdentity().label}. The provider may charge for this. Replaces the current profile.`}>
                <ConfirmButton label={data.source === "ai" ? "Re-run AI analysis" : "Analyze with AI"} className="btn-ghost"
                  confirmText={`Send your manuscript text to ${aiIdentity().label} for analysis? The provider may charge your account. This replaces the current profile, including your corrections.`} />
              </form>
            )}
          </div>
        </section>
      )}

      <section id="manuscript" className="card scroll-mt-24 space-y-5">
        <div className="flex items-center justify-between">
          <h2 className="text-lg font-medium">Manuscript</h2>
          {current && <span className="text-xs text-muted">Uploading a new version replaces the profile</span>}
        </div>
        {manuscripts.length > 0 && (
          <ul className="divide-y divide-border rounded-xl border border-border">
            {manuscripts.map((m, i) => (
              <li key={m.id} className="flex flex-wrap items-center justify-between gap-3 p-4">
                <div className="flex min-w-0 items-center gap-3">
                  <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-lg bg-surface-2 text-accent-2"><Icon name="doc" /></span>
                  <div className="min-w-0">
                    <a href={`/api/manuscripts/${m.id}/file`} className="block truncate font-medium hover:text-accent-2">{m.originalName}</a>
                    <p className="text-xs text-muted">
                      {m.sizeBytes < 1024 * 1024 ? `${Math.max(1, Math.round(m.sizeBytes / 1024))} KB` : `${(m.sizeBytes / 1024 / 1024).toFixed(1)} MB`}{m.pageCount ? ` · ${m.pageCount} pages` : ""} · {fmtDate(m.createdAt)}
                      {i === 0 ? " · current" : ""}
                    </p>
                  </div>
                </div>
                <div className="flex items-center gap-2">
                  <Badge tone={m.status === "READY" ? "good" : m.status === "FAILED" ? "bad" : "accent"}>{m.status.toLowerCase()}</Badge>
                  <form action={deleteManuscript.bind(null, m.id)}>
                    <ConfirmButton label="Delete" confirmText="Delete this manuscript, its analysis, and the file permanently?" className="btn-ghost px-3 py-1.5 text-sm" />
                  </form>
                </div>
              </li>
            ))}
          </ul>
        )}
        <UploadForm action={uploadManuscript.bind(null, project.id)} replacing={!!current} aiLabel={mode === "ai" ? aiIdentity().label : null} />
      </section>

      <details className="card group">
        <summary className="flex cursor-pointer list-none items-center justify-between text-lg font-medium">
          Project settings <span className="text-sm text-muted group-open:hidden">Show</span>
        </summary>
        <div className="mt-5 space-y-5">
          <RenameForm action={renameProject.bind(null, project.id)} title={project.title} />
          <div className="flex flex-wrap gap-2 border-t border-border pt-5">
            <form action={setArchived.bind(null, project.id, !project.archivedAt)}>
              <button className="btn-ghost">{project.archivedAt ? "Unarchive" : "Archive"}</button>
            </form>
            <form action={deleteProject.bind(null, project.id)}>
              <ConfirmButton label="Delete project" confirmText="Delete this project and all uploaded files permanently? This cannot be undone." />
            </form>
          </div>
        </div>
      </details>
    </div>
  );
}
