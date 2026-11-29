import Link from "next/link";
import { notFound } from "next/navigation";
import { labelsToOrds, Sources } from "@/components/sources";
import { Badge, Icon, PageHeader } from "@/components/ui";
import { requireUser } from "@/lib/auth";
import { requireOwnedProject } from "@/lib/authz";
import { db } from "@/lib/db";
import { fmtDate, readable } from "@/lib/format";
import { ISSUE_KINDS, PROFILE_FIELDS, type ProfileFieldKey, type StoredProfile } from "@/lib/manuscript/profile-schema";
import { confirmProfile, saveProfile } from "../../actions";
import { RESEARCH_TYPES } from "@/lib/standard/types";
import { ProfileEditor } from "../../forms";

const BASIS = {
  stated: { tone: "good", label: "From manuscript" },
  inferred: { tone: "warn", label: "AI’s best guess: check it" },
  not_found: { tone: "bad", label: "Not found" },
} as const;

export default async function ProfilePage({ params, searchParams }: { params: Promise<{ id: string }>; searchParams: Promise<{ edit?: string }> }) {
  const user = await requireUser();
  const project = await requireOwnedProject(user.id, (await params).id);
  const editing = (await searchParams).edit === "1";
  const manuscript = await db.manuscript.findFirst({
    where: { projectId: project.id },
    orderBy: { createdAt: "desc" },
    include: { profile: true, chunks: { select: { ord: true, page: true, heading: true, text: true } } },
  });
  if (!manuscript?.profile) notFound();
  const profile = manuscript.profile;
  const data = profile.data as StoredProfile;
  const chunks = new Map(manuscript.chunks.map((c) => [c.ord, c]));
  const keys = Object.keys(PROFILE_FIELDS) as ProfileFieldKey[];
  const headings = data.source === "headings";

  return (
    <div className="space-y-8">
      <div>
        <Link href={`/projects/${project.id}`} className="text-sm text-muted hover:text-foreground">← {project.title}</Link>
        <PageHeader eyebrow="Research profile" title={data.title || project.title}>
          <div className="flex flex-wrap gap-2">
            <Link href={editing ? `/projects/${project.id}/profile` : `/projects/${project.id}/profile?edit=1`} className="btn-ghost">
              <Icon name="edit" className="h-4 w-4" /> {editing ? "Done editing" : "Correct details"}
            </Link>
            {!profile.confirmedAt && !editing && (
              <form action={confirmProfile.bind(null, manuscript.id)}>
                <button className="btn"><Icon name="check" className="h-4 w-4" /> Confirm profile</button>
              </form>
            )}
          </div>
        </PageHeader>
        <div className="card flex flex-wrap items-center gap-3 p-4 text-sm">
          {profile.confirmedAt ? (
            <Badge tone="good"><Icon name="check" className="h-3 w-3" /> Verified {fmtDate(profile.confirmedAt)}</Badge>
          ) : (
            <Badge tone="warn">Not yet verified</Badge>
          )}
          <span className="text-muted">
            The panel will question you from this profile. Check each section, correct anything wrong, then confirm.
            {manuscript.lowText && " Text extraction quality was low, so double-check details."}
          </span>
        </div>
        {headings && (
          <div className="card mt-4 border-accent/30 p-4 text-sm text-muted">
            <p><span className="font-medium text-foreground">Built from your section headings, without AI.</span> Each field shows an excerpt from the
            section whose heading matched. That’s a starting point, not an interpretation. Use <span className="text-foreground">Correct details</span> to
            rewrite each field in your own words and fill in anything marked not found. Writing it yourself is good defense practice too.</p>
          </div>
        )}
        <p className="mt-3 text-sm text-muted">
          Research type: <span className="text-foreground">{RESEARCH_TYPES[data.researchType ?? "other"]}</span>
          {headings && " (suggested from keywords; change it under Correct details)"}
        </p>
      </div>

      {editing ? (
        <div className="card">
          <ProfileEditor
            action={saveProfile.bind(null, manuscript.id)} researchType={data.researchType} researchTypes={RESEARCH_TYPES}
            fields={keys.map((k) => ({ key: k, label: PROFILE_FIELDS[k], value: data.fields[k].basis === "not_found" && headings ? "" : data.fields[k].value }))}
          />
        </div>
      ) : (
        <>
          <section className="grid gap-4 md:grid-cols-2">
            {keys.map((k, i) => {
              const f = data.fields[k];
              const b = headings && f.basis === "stated" && !f.edited ? { tone: "neutral" as const, label: "Excerpt: rewrite in your words" } : BASIS[f.basis];
              return (
                <article key={k} className={`card fade-up ${k === "overview" ? "md:col-span-2" : ""}`} style={{ animationDelay: `${Math.min(i, 8) * 40}ms` }}>
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <h2 className="text-sm font-medium uppercase tracking-wider text-muted">{PROFILE_FIELDS[k]}</h2>
                    <div className="flex gap-1.5">
                      {f.edited && <Badge tone="accent">Corrected by you</Badge>}
                      <Badge tone={b.tone}>{b.label}</Badge>
                    </div>
                  </div>
                  <p className={`mt-3 whitespace-pre-line leading-relaxed ${f.basis === "not_found" ? "text-muted italic" : ""}`}>{readable(f.value, chunks)}</p>
                  <Sources ords={labelsToOrds(f.sources)} chunks={chunks} />
                </article>
              );
            })}
          </section>

          {headings ? (
            <p className="card text-sm text-muted">
              Potential issues and likely questions are written by the AI in AI-Enhanced Mode. In Standard Mode, the panel draws questions from the built-in
              question bank for your research type.
            </p>
          ) : (<>
          <section className="card">
            <div className="flex items-center gap-3">
              <span className="flex h-10 w-10 items-center justify-center rounded-xl bg-amber-400/15 text-amber-300"><Icon name="alert" /></span>
              <div>
                <h2 className="font-display text-2xl font-semibold">Potential issues to verify</h2>
                <p className="text-sm text-muted">Possible gaps a panel might notice. These are prompts for your review, not verdicts on your research.</p>
              </div>
            </div>
            {data.issues.length === 0 ? (
              <p className="mt-5 text-sm text-muted">No potential issues were flagged.</p>
            ) : (
              <ul className="mt-5 space-y-3">
                {data.issues.map((issue, i) => (
                  <li key={i} className="rounded-xl border border-border bg-background/50 p-4">
                    <Badge tone="warn">{ISSUE_KINDS[issue.kind]}</Badge>
                    <p className="mt-2 text-sm leading-relaxed">{readable(issue.description, chunks)}</p>
                    <Sources ords={labelsToOrds(issue.sources)} chunks={chunks} />
                  </li>
                ))}
              </ul>
            )}
          </section>

          <section className="card">
            <h2 className="font-display text-2xl font-semibold">Questions you’re likely to face</h2>
            <p className="text-sm text-muted">A preview. The live panel will ask and follow up based on your answers.</p>
            <ol className="mt-5 grid gap-3 md:grid-cols-2">
              {data.likelyQuestions.map((q, i) => (
                <li key={i} className="rounded-xl border border-border bg-background/50 p-4">
                  <div className="flex items-center gap-2">
                    <span className="font-mono text-xs text-accent-2">Q{i + 1}</span>
                    <Badge>{q.category}</Badge>
                  </div>
                  <p className="mt-2 leading-snug">{readable(q.question, chunks)}</p>
                  <Sources ords={labelsToOrds(q.sources)} chunks={chunks} />
                </li>
              ))}
            </ol>
          </section>
          </>)}

          {data.extractionNotes && <p className="text-xs text-muted">Extraction notes: {data.extractionNotes}</p>}
        </>
      )}
    </div>
  );
}
