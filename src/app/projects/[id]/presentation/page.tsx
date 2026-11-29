import Link from "next/link";
import { isRunning, isStale } from "@/lib/jobs";
import { redirect } from "next/navigation";
import { AutoRefresh } from "@/components/auto-refresh";
import { MeterList } from "@/components/charts";
import { labelsToOrds, Sources } from "@/components/sources";
import { Badge, Icon, PageHeader } from "@/components/ui";
import { requireUser } from "@/lib/auth";
import { requireOwnedProject } from "@/lib/authz";
import { db } from "@/lib/db";
import { readable } from "@/lib/format";
import { FLAG_KINDS, PRESENTATION_SECTIONS, presentationScore, type PresentationAnalysis, type SectionKey } from "@/lib/presentation/analysis-schema";
import type { Delivery } from "@/lib/presentation/delivery";
import type { Slide } from "@/lib/presentation/slides";
import { deletePresentation, deleteRecording, retryPresentation, submitPresentation } from "../../presentation-actions";
import { ConfirmButton } from "../../forms";
import { PresentationForm } from "../../presentation-form";

const PACE = { slow: "on the slow side", typical: "in a typical range", fast: "on the fast side" } as const;
const TIMING = { short: "shorter than your target", on_target: "close to your target", long: "longer than your target" } as const;

export default async function PresentationStudio({ params }: { params: Promise<{ id: string }> }) {
  const user = await requireUser();
  const project = await requireOwnedProject(user.id, (await params).id);
  const manuscript = await db.manuscript.findFirst({ where: { projectId: project.id }, orderBy: { createdAt: "desc" }, include: { profile: true } });
  if (!manuscript?.profile?.confirmedAt) redirect(`/projects/${project.id}`);
  const p = await db.presentation.findFirst({ where: { projectId: project.id }, orderBy: { createdAt: "desc" } });
  const chunks = await db.documentChunk.findMany({ where: { manuscriptId: p?.manuscriptId ?? manuscript.id }, select: { ord: true, page: true, heading: true, text: true } });
  const chunkMap = new Map(chunks.map((c) => [c.ord, c]));
  const stale = !!p && isStale(p);
  const busy = !!p && isRunning(p.status) && !stale;
  const raw = p?.analysis as ((PresentationAnalysis & { delivery: Delivery | null }) | { kind: "standard"; delivery: Delivery | null }) | null;
  const standard = raw && "kind" in raw ? raw : null;
  const a = raw && !("kind" in raw) ? raw : null;
  const slides = (p?.slides ?? []) as Slide[];
  const score = a ? presentationScore(a) : null;

  return (
    <div className="space-y-8">
      <AutoRefresh active={busy} />
      <div>
        <Link href={`/projects/${project.id}`} className="text-sm text-muted hover:text-foreground">← {project.title}</Link>
        <PageHeader eyebrow="Presentation Studio" title="Present before you defend" />
        <p className="-mt-4 max-w-2xl text-muted">
          Upload your slides and record a run-through. We check them against your manuscript, review clarity and coverage,
          and the panel can then question what you presented. This step is optional.
        </p>
      </div>

      {busy && (
        <section className="card relative overflow-hidden">
          <div className="shimmer absolute inset-x-0 top-0 h-0.5" aria-hidden />
          <h2 className="font-medium">Reviewing your presentation…</h2>
          <p className="mt-1 text-sm text-muted">{p?.stage ?? "Queued"} · usually under a minute or two.</p>
        </section>
      )}

      {p && (p.status === "FAILED" || stale) && (
        <section className="card flex flex-wrap items-start gap-3 border-danger/40">
          <Icon name="alert" className="mt-0.5 h-5 w-5 text-danger" />
          <div className="flex-1">
            <h2 className="font-medium">The review didn’t finish</h2>
            <p className="mt-1 text-sm text-muted">{stale ? "The review was interrupted (for example, the server restarted)." : p.errorMessage}</p>
          </div>
          <form action={retryPresentation.bind(null, p.id)}><button className="btn-ghost text-sm">Try again</button></form>
        </section>
      )}

      {p?.status === "READY" && standard && (
        <section className="grid gap-4 lg:grid-cols-2">
          <div className="card">
            <p className="text-sm text-muted"><Badge tone="good">Standard Mode</Badge></p>
            <h2 className="mt-3 font-medium">Structured checks</h2>
            <ul className="mt-3 space-y-2 text-sm text-muted">
              <li>{slides.length ? `${slides.length} slides read; ${slides.filter((x) => !x.text.trim()).length} have no text (images only).` : "No slides submitted."}</li>
              <li>{p.transcript ? `Transcript: ${p.transcript.trim().split(/\s+/).length.toLocaleString()} words.` : "No transcript submitted."}</li>
            </ul>
            <p className="mt-4 text-xs text-muted">
              Standard Mode measures delivery locally and doesn’t judge content. A section-by-section review and the slide-to-manuscript check are done by
              the AI in AI-Enhanced Mode. Use the slide text below to compare against your manuscript yourself.
            </p>
          </div>
          <div className="card">
            <h2 className="font-medium">Delivery observations</h2>
            {standard.delivery ? (
              <ul className="mt-3 space-y-2 text-sm text-muted">
                {standard.delivery.timing && <li>Your talk ran <span className="text-foreground">{standard.delivery.timing.actualMin} min</span>, {TIMING[standard.delivery.timing.status]} of {standard.delivery.timing.targetMin} min.</li>}
                {standard.delivery.wpm && standard.delivery.pace && <li>About <span className="text-foreground">{standard.delivery.wpm} words per minute</span>, {PACE[standard.delivery.pace]} for a defense talk.</li>}
                <li>Filler words: <span className="text-foreground">{standard.delivery.fillerPer100} per 100 words</span>{standard.delivery.fillers.length ? ` (${standard.delivery.fillers.slice(0, 4).map((f) => `“${f.word}” ×${f.count}`).join(", ")})` : ""}.</li>
                {standard.delivery.repeated.length > 0 && <li>Repeated phrases: {standard.delivery.repeated.map((r) => `“${r.phrase}” ×${r.count}`).join(", ")}.</li>}
                <li className="text-xs">From the transcript. Pauses and volume aren’t measured. These describe communication habits, not ability or confidence.</li>
              </ul>
            ) : <p className="mt-3 text-sm text-muted">No transcript was provided, so delivery wasn’t measured.</p>}
          </div>
        </section>
      )}

      {p?.status === "READY" && a && (
        <>
          <section className="grid gap-4 lg:grid-cols-[1fr_1.4fr]">
            <div className="card">
              <p className="text-sm text-muted">Presentation communication</p>
              <p className="mt-2 text-6xl font-semibold leading-none">{score ?? "n/a"}{score !== null && <span className="ml-1 text-xl font-normal text-muted">/100</span>}</p>
              <p className="mt-4 text-sm leading-relaxed text-muted">{readable(a.summary, chunkMap)}</p>
              <p className="mt-4 text-xs text-muted">Counts toward the “Presentation communication” part of readiness reports for defenses you complete from now on.</p>
            </div>
            <div className="card">
              <h2 className="font-medium">Coverage and clarity</h2>
              <div className="mt-4">
                <MeterList caption="Presentation review by part" rows={(Object.keys(PRESENTATION_SECTIONS) as SectionKey[]).map((k) => ({
                  label: PRESENTATION_SECTIONS[k],
                  value: a.sections[k].score === null ? null : Math.round(((a.sections[k].score! - 1) / 4) * 100),
                  note: "Couldn’t be judged from what was provided",
                }))} />
              </div>
            </div>
          </section>

          <section className="card">
            <div className="flex items-center gap-3">
              <span className="flex h-10 w-10 items-center justify-center rounded-xl bg-amber-400/15 text-amber-300"><Icon name="alert" /></span>
              <div>
                <h2 className="font-display text-2xl font-semibold">Slide-to-manuscript check</h2>
                <p className="text-sm text-muted">Places where the presentation and the manuscript may not match. Check each one; they are not verdicts.</p>
              </div>
            </div>
            {a.flags.length === 0 ? <p className="mt-4 text-sm text-muted">No mismatches were flagged.</p> : (
              <ul className="mt-5 space-y-3">
                {a.flags.map((f, i) => (
                  <li key={i} className="rounded-xl border border-border bg-background/50 p-4">
                    <div className="flex flex-wrap gap-2">
                      <Badge tone="warn">{FLAG_KINDS[f.kind]}</Badge>
                      <Badge>{f.slide ? `Slide ${f.slide}` : "Spoken / whole deck"}</Badge>
                    </div>
                    <p className="mt-2 text-sm leading-relaxed">{readable(f.description, chunkMap)}</p>
                    <Sources ords={labelsToOrds(f.sources)} chunks={chunkMap} />
                  </li>
                ))}
              </ul>
            )}
          </section>

          <section className="grid gap-4 lg:grid-cols-2">
            <div className="card">
              <h2 className="font-medium">Section notes</h2>
              <dl className="mt-3 space-y-3 text-sm">
                {(Object.keys(PRESENTATION_SECTIONS) as SectionKey[]).map((k) => (
                  <div key={k}><dt className="font-medium">{PRESENTATION_SECTIONS[k]}</dt><dd className="text-muted">{readable(a.sections[k].comment, chunkMap)}</dd></div>
                ))}
              </dl>
            </div>
            <div className="space-y-4">
              <div className="card">
                <h2 className="font-medium">Delivery observations</h2>
                {a.delivery ? (
                  <ul className="mt-3 space-y-2 text-sm text-muted">
                    {a.delivery.timing && <li>Your talk ran <span className="text-foreground">{a.delivery.timing.actualMin} min</span>, {TIMING[a.delivery.timing.status]} of {a.delivery.timing.targetMin} min.</li>}
                    {a.delivery.wpm && a.delivery.pace && <li>About <span className="text-foreground">{a.delivery.wpm} words per minute</span>, {PACE[a.delivery.pace]} for a defense talk.</li>}
                    <li>Filler words: <span className="text-foreground">{a.delivery.fillerPer100} per 100 words</span>{a.delivery.fillers.length ? ` (${a.delivery.fillers.slice(0, 4).map((f) => `“${f.word}” ×${f.count}`).join(", ")})` : ""}.</li>
                    {a.delivery.repeated.length > 0 && <li>Repeated phrases: {a.delivery.repeated.map((r) => `“${r.phrase}” ×${r.count}`).join(", ")}.</li>}
                    <li className="text-xs">From the transcript. Pauses and volume aren’t measured. These describe communication habits, not ability or confidence.</li>
                  </ul>
                ) : <p className="mt-3 text-sm text-muted">No transcript was provided, so delivery wasn’t measured.</p>}
              </div>
              <div className="card">
                <h2 className="font-medium text-emerald-300">What worked</h2>
                <ul className="mt-2 list-disc space-y-1 pl-5 text-sm text-muted">{a.strengths.map((s) => <li key={s}>{readable(s, chunkMap)}</li>)}</ul>
                <h2 className="mt-4 font-medium text-amber-300">To improve</h2>
                <ul className="mt-2 list-disc space-y-1 pl-5 text-sm text-muted">{a.improvements.map((s) => <li key={s}>{readable(s, chunkMap)}</li>)}</ul>
              </div>
            </div>
          </section>
        </>
      )}

      {p && (
        <section className="card space-y-4">
          <h2 className="font-medium">Submitted material</h2>
          <p className="text-sm text-muted">
            {p.slidesName ? `Slides: ${p.slidesName} (${slides.length} slides)` : "No slides"} · Target {p.targetMinutes} min
            {p.transcriptSource ? ` · Transcript: ${p.transcriptSource === "live" ? "live transcription" : "typed"}` : " · No transcript"}
          </p>
          {p.audioKey && (
            <div className="space-y-2">
              <audio controls preload="none" src={`/api/presentations/${p.id}/audio`} className="w-full" />
              <form action={deleteRecording.bind(null, p.id)}>
                <ConfirmButton label="Delete recording" confirmText="Delete the stored recording? The transcript and review stay." className="btn-ghost px-3 py-1.5 text-xs" />
              </form>
            </div>
          )}
          {p.transcript && (
            <details><summary className="cursor-pointer text-sm text-muted hover:text-foreground">Transcript</summary><p className="mt-2 whitespace-pre-line text-sm leading-relaxed">{p.transcript}</p></details>
          )}
          {slides.length > 0 && (
            <details><summary className="cursor-pointer text-sm text-muted hover:text-foreground">Slide text</summary>
              <ol className="mt-2 space-y-2 text-sm">{slides.map((s) => <li key={s.n}><span className="font-mono text-xs text-accent-2">Slide {s.n}</span><p className="whitespace-pre-line text-muted">{s.text || "(no text)"}</p></li>)}</ol>
            </details>
          )}
          <form action={deletePresentation.bind(null, p.id)}>
            <ConfirmButton label="Delete this presentation" confirmText="Delete the slides, recording, transcript, and review?" className="btn-ghost px-3 py-1.5 text-xs text-muted" />
          </form>
        </section>
      )}

      {p ? (
        <details className="card">
          <summary className="cursor-pointer font-medium">Submit a new version</summary>
          <div className="mt-6"><PresentationForm action={submitPresentation.bind(null, project.id)} /></div>
        </details>
      ) : (
        <PresentationForm action={submitPresentation.bind(null, project.id)} />
      )}
    </div>
  );
}
