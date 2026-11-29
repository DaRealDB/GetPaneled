import Link from "next/link";
import { isRunning, isStale } from "@/lib/jobs";
import { AutoRefresh } from "@/components/auto-refresh";
import { Badge, Icon, PageHeader } from "@/components/ui";
import { requireUser } from "@/lib/auth";
import { db } from "@/lib/db";
import { aiReady } from "@/lib/ai/settings";
import { ModeForm } from "../mode-form";
import { fmtDate } from "@/lib/format";
import { journeyProgress, projectJourney } from "@/lib/journey";
import { createProject } from "../projects/actions";
import { CreateProjectForm } from "../projects/forms";

export default async function Dashboard({ searchParams }: { searchParams: Promise<{ archived?: string }> }) {
  const user = await requireUser();
  const showArchived = (await searchParams).archived === "1";
  const ready = await aiReady();
  const projects = await db.researchProject.findMany({
    where: { ownerId: user.id, archivedAt: showArchived ? { not: null } : null },
    orderBy: { updatedAt: "desc" },
    include: {
      manuscripts: { orderBy: { createdAt: "desc" }, take: 1, include: { profile: { select: { confirmedAt: true } } } },
      _count: { select: { sessions: { where: { status: "COMPLETED" } }, presentations: { where: { status: "READY" } } } },
    },
  });
  const rows = projects.map((p) => {
    const m = p.manuscripts[0] ?? null;
    const steps = projectJourney(m, m?.profile ?? null, p._count.sessions, p._count.presentations > 0);
    return { p, m, steps, progress: journeyProgress(steps), next: steps.find((s) => s.state === "current") };
  });
  const stats = [
    { label: "Active projects", value: showArchived ? "—" : rows.length },
    { label: "Manuscripts analyzed", value: rows.filter((r) => r.m?.status === "READY").length },
    { label: "Defenses completed", value: rows.reduce((n, r) => n + r.p._count.sessions, 0) },
  ];

  return (
    <div>
      <AutoRefresh active={rows.some((r) => r.m && isRunning(r.m.status) && !isStale(r.m))} />
      <PageHeader eyebrow="Dashboard" title={showArchived ? "Archived projects" : "Your defense prep"}>
        <Link href={showArchived ? "/dashboard" : "/dashboard?archived=1"} className="btn-ghost text-sm">
          {showArchived ? "Back to active" : "View archived"}
        </Link>
      </PageHeader>

      {user.mode === null && !showArchived && (
        <section className="card mb-8 border-accent/40">
          <p className="text-xs font-medium uppercase tracking-[0.2em] text-accent">Welcome</p>
          <h2 className="font-display mt-1 text-2xl font-semibold">How would you like to practice?</h2>
          <p className="mt-1 text-sm text-muted">You can switch any time in Settings. Your projects and sessions are kept either way.</p>
          <div className="mt-5"><ModeForm current={null} aiAvailable={ready} /></div>
        </section>
      )}
      {user.mode === "ai" && !ready && (
        <Link href="/settings#ai" className="card card-hover mb-6 flex flex-wrap items-center justify-between gap-3 border-amber-400/50 bg-amber-400/5">
          <span className="flex items-center gap-3">
            <Icon name="alert" className="h-5 w-5 text-amber-300" />
            <span>
              <span className="block font-medium">AI-Enhanced Mode needs a connection</span>
              <span className="text-sm text-muted">Add an Anthropic API key in Settings, or switch back to Standard Mode.</span>
            </span>
          </span>
          <span className="btn">Open Settings <Icon name="arrow" className="h-4 w-4" /></span>
        </Link>
      )}
      {!showArchived && (
        <div className="fade-up delay-1 mb-8 grid grid-cols-3 gap-3">
          {stats.map((s) => (
            <div key={s.label} className="card p-4 sm:p-5">
              <p className="font-display text-3xl font-semibold">{s.value}</p>
              <p className="mt-1 text-xs text-muted sm:text-sm">{s.label}</p>
            </div>
          ))}
        </div>
      )}

      <div className="grid gap-8 lg:grid-cols-[1fr_360px]">
        <section className="fade-up delay-2">
          {rows.length === 0 ? (
            <div className="card flex flex-col items-center py-16 text-center">
              <span className="float flex h-16 w-16 items-center justify-center rounded-2xl bg-accent/15 text-accent-2"><Icon name="doc" className="h-8 w-8" /></span>
              <h2 className="font-display mt-6 text-2xl font-semibold">{showArchived ? "Nothing archived" : "Your first defense starts here"}</h2>
              <p className="mt-2 max-w-sm text-sm text-muted">
                {showArchived ? "Archived projects will appear here." : "Create a project for your thesis, upload the manuscript, and we’ll build your research profile."}
              </p>
              {!showArchived && (
                <ol className="mt-8 grid w-full max-w-xl gap-3 text-left sm:grid-cols-2">
                  {[
                    ["Create a project", "Give it your thesis title (the form on the right)."],
                    ["Upload your manuscript", "PDF or Word. GetPaneled reads it and drafts your research profile."],
                    ["Check the summary", "Fix anything it got wrong, then confirm."],
                    ["Face the panel", "Answer questions, get feedback and a readiness report."],
                  ].map(([t, d], i) => (
                    <li key={t} className="flex gap-3 rounded-xl border border-border bg-background/40 p-3">
                      <span className="flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-accent/20 text-xs font-semibold text-accent-2">{i + 1}</span>
                      <span><span className="block text-sm font-medium">{t}</span><span className="text-xs text-muted">{d}</span></span>
                    </li>
                  ))}
                </ol>
              )}
            </div>
          ) : (
            <ul className="space-y-4">
              {rows.map(({ p, m, progress, next }) => (
                <li key={p.id}>
                  <Link href={`/projects/${p.id}`} className="card card-hover block">
                    <div className="flex items-start justify-between gap-4">
                      <div className="min-w-0">
                        <h2 className="truncate text-lg font-medium">{p.title}</h2>
                        <p className="mt-1 text-sm capitalize text-muted">{p.defenseType.toLowerCase()} defense · updated {fmtDate(p.updatedAt)}</p>
                      </div>
                      {m && isRunning(m.status) && !isStale(m) ? (
                        <Badge tone="accent">Analyzing…</Badge>
                      ) : m && (m.status === "FAILED" || isStale(m)) ? (
                        <Badge tone="bad">Needs attention</Badge>
                      ) : m?.profile?.confirmedAt ? (
                        <Badge tone="good">Profile verified</Badge>
                      ) : null}
                    </div>
                    <div className="mt-5 flex items-center gap-3">
                      <span className="h-1.5 flex-1 overflow-hidden rounded-full bg-border">
                        <span className="block h-full rounded-full bg-gradient-to-r from-accent to-accent-2 transition-all" style={{ width: `${Math.max(progress, 4)}%` }} />
                      </span>
                      <span className="font-mono text-xs text-muted">{progress}%</span>
                    </div>
                    {next && (
                      <p className="mt-3 flex items-center gap-1.5 text-sm text-accent-2">
                        Next: {next.label.toLowerCase()} · {next.hint.toLowerCase()} <Icon name="arrow" className="h-3.5 w-3.5" />
                      </p>
                    )}
                  </Link>
                </li>
              ))}
            </ul>
          )}
        </section>
        <aside className="fade-up delay-3"><CreateProjectForm action={createProject} /></aside>
      </div>
    </div>
  );
}
