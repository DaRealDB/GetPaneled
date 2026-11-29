import Link from "next/link";
import { redirect } from "next/navigation";
import { Badge, Icon, PanelistAvatar, type IconName } from "@/components/ui";
import { getCurrentUser } from "@/lib/auth";
import { PANELISTS } from "@/lib/panel";

const LOOP = ["Upload", "Understand", "Present", "Defend", "Evaluate", "Improve"];

const FEATURES: { icon: IconName; title: string; body: string }[] = [
  { icon: "book", title: "Manuscript intelligence", body: "We read your study and build a research profile: objectives, methods, findings, limitations. You check it and fix anything we got wrong." },
  { icon: "quote", title: "Evidence-grounded questions", body: "Questions link to the manuscript section and page they draw on, and say whether they quote it, infer from it, or ask about something it leaves out." },
  { icon: "users", title: "A real panel, simulated", body: "Five examiners with distinct styles: the Methodologist probes your sampling while the Critical Examiner tests your claims." },
  { icon: "gauge", title: "Readiness that explains itself", body: "No mystery percentages. A transparent rubric shows what was strong, what was missing, and what to practice next." },
];

const SAMPLE_SCORES: [string, number][] = [["Accuracy", 4], ["Understanding", 3], ["Justification", 2], ["Clarity", 4]];

function DefenseRoomPreview() {
  return (
    <div className="relative">
      <div className="absolute -inset-6 rounded-[2rem] bg-accent/10 blur-3xl" aria-hidden />
      <div className="card relative space-y-5 p-5 sm:p-6">
        <div className="flex items-center justify-between">
          <div className="flex -space-x-2">
            {PANELISTS.map((p) => <PanelistAvatar key={p.id} id={p.id} size="sm" />)}
          </div>
          <Badge tone="warn">Sample · not a real session</Badge>
        </div>

        <div className="rounded-xl border border-border bg-background/60 p-4">
          <div className="flex items-center gap-3">
            <PanelistAvatar id="method" ring />
            <div>
              <p className="text-sm font-medium">The Methodologist</p>
              <p className="text-xs text-muted">Question 3 of 8 · Methodological</p>
            </div>
          </div>
          <p className="font-display mt-4 text-lg leading-snug">
            “You surveyed 120 students from one campus. Why is that sample adequate to support the generalization in your conclusion?”
          </p>
          <div className="mt-3 flex flex-wrap gap-2 text-xs">
            <Badge tone="accent"><Icon name="doc" className="h-3 w-3" /> Ch. 3 · Sampling · p. 41</Badge>
            <Badge>Quotes manuscript</Badge>
          </div>
        </div>

        <div className="rounded-xl border border-border bg-background/60 p-4">
          <p className="mb-3 text-xs font-medium uppercase tracking-wider text-muted">Answer feedback</p>
          <div className="space-y-2.5">
            {SAMPLE_SCORES.map(([k, v]) => (
              <div key={k} className="flex items-center gap-3 text-sm">
                <span className="w-28 text-muted">{k}</span>
                <span className="h-2 flex-1 overflow-hidden rounded-full bg-border">
                  <span className="block h-full rounded-full bg-gradient-to-r from-accent to-accent-2" style={{ width: `${v * 20}%` }} />
                </span>
                <span className="w-8 text-right font-mono text-xs">{v}/5</span>
              </div>
            ))}
          </div>
          <p className="mt-3 text-xs text-muted">
            <span className="text-amber-300">To improve:</span> tie the sample to your objective, then acknowledge the single-campus trade-off.
          </p>
        </div>
      </div>
    </div>
  );
}

export default async function Home() {
  if (await getCurrentUser()) redirect("/dashboard");
  return (
    <div className="space-y-28">
      <section className="relative grid items-center gap-12 pt-6 lg:grid-cols-[1.1fr_1fr]">
        <div className="grid-bg pointer-events-none absolute inset-0 -z-10" aria-hidden />
        <div>
          <div className="fade-up"><Badge tone="accent"><Icon name="spark" className="h-3 w-3" /> Face the panel before the panel</Badge></div>
          <h1 className="font-display fade-up delay-1 mt-5 text-5xl font-semibold leading-[1.05] tracking-tight sm:text-6xl">
            Your thesis deserves a <span className="text-gradient">tougher practice.</span>
          </h1>
          <p className="fade-up delay-2 mt-6 max-w-xl text-lg text-muted">
            Upload your manuscript, face a simulated academic panel that has actually read it, and get honest,
            evidence-backed feedback on how ready you are to defend.
          </p>
          <div className="fade-up delay-3 mt-8 flex flex-wrap gap-3">
            <Link href="/signup" className="btn px-6 py-3 text-base">Start preparing <Icon name="arrow" className="h-4 w-4" /></Link>
            <a href="#how" className="btn-ghost px-6 py-3 text-base">See how it works</a>
          </div>
          <p className="mt-6 flex items-center gap-2 text-xs text-muted">
            <Icon name="shield" className="h-4 w-4 text-emerald-300" /> Private by default. Only you can open your uploaded files.
          </p>
        </div>
        <div className="float"><DefenseRoomPreview /></div>
      </section>

      <section id="how" className="scroll-mt-24">
        <p className="text-center text-xs font-medium uppercase tracking-[0.2em] text-accent">The core loop</p>
        <h2 className="font-display mt-3 text-center text-3xl font-semibold sm:text-4xl">Practice like it’s the real room</h2>
        <ol className="mt-10 flex flex-wrap items-center justify-center gap-2">
          {LOOP.map((step, i) => (
            <li key={step} className="flex items-center gap-2">
              <span className="rounded-full border border-border bg-surface px-4 py-2 text-sm">
                <span className="mr-2 font-mono text-xs text-accent-2">{String(i + 1).padStart(2, "0")}</span>{step}
              </span>
              {i < LOOP.length - 1 && <Icon name="arrow" className="h-4 w-4 text-muted" />}
            </li>
          ))}
          <li className="flex items-center gap-2"><Icon name="arrow" className="h-4 w-4 text-muted" /><span className="text-sm text-accent-2">Defend again</span></li>
        </ol>
        <div className="mt-12 grid gap-4 sm:grid-cols-2">
          {FEATURES.map((f) => (
            <div key={f.title} className="card card-hover">
              <span className="flex h-10 w-10 items-center justify-center rounded-xl bg-accent/15 text-accent-2"><Icon name={f.icon} /></span>
              <h3 className="mt-4 text-lg font-medium">{f.title}</h3>
              <p className="mt-2 text-sm leading-relaxed text-muted">{f.body}</p>
            </div>
          ))}
        </div>
      </section>

      <section>
        <p className="text-xs font-medium uppercase tracking-[0.2em] text-accent">Meet your panel</p>
        <h2 className="font-display mt-3 text-3xl font-semibold sm:text-4xl">Five examiners. One fair standard.</h2>
        <p className="mt-3 max-w-2xl text-muted">Their personalities change how they question you. Every answer is scored against the same rubric.</p>
        <div className="mt-8 grid gap-4 sm:grid-cols-2 lg:grid-cols-5">
          {PANELISTS.map((p) => (
            <div key={p.id} className="card card-hover relative overflow-hidden p-5">
              <span className="absolute inset-x-0 top-0 h-1" style={{ background: p.color }} aria-hidden />
              <PanelistAvatar id={p.id} size="lg" />
              <h3 className="mt-4 font-medium">{p.name}</h3>
              <p className="mt-1 text-sm text-muted">{p.focus}</p>
            </div>
          ))}
        </div>
      </section>

      <section className="grid gap-6 lg:grid-cols-2">
        {[
          { title: "Difficulty", sub: "How hard the questions are", levels: ["Warm-up", "Standard", "Challenging", "Advanced", "Expert Panel"] },
          { title: "Strictness", sub: "How hard the panel pushes back", levels: ["Supportive", "Balanced", "Formal", "Strict", "Very Strict"] },
        ].map((d) => (
          <div key={d.title} className="card">
            <h3 className="font-display text-2xl font-semibold">{d.title}</h3>
            <p className="text-sm text-muted">{d.sub}</p>
            <div className="mt-5 grid grid-cols-5 gap-1.5">
              {d.levels.map((l, i) => (
                <div key={l} className="space-y-2 text-center">
                  <div className="h-2 rounded-full" style={{ background: `rgb(59 130 246 / ${0.25 + i * 0.18})` }} />
                  <p className="text-[11px] leading-tight text-muted">{l}</p>
                </div>
              ))}
            </div>
          </div>
        ))}
        <p className="text-sm text-muted lg:col-span-2">
          Set them independently: an Expert Panel that stays supportive, or Standard questions from a very strict examiner.
        </p>
      </section>

      <section className="card relative overflow-hidden p-10 text-center">
        <div className="grid-bg pointer-events-none absolute inset-0" aria-hidden />
        <h2 className="font-display relative text-3xl font-semibold sm:text-4xl">Know your research. <span className="text-gradient">Defend your work.</span></h2>
        <p className="relative mx-auto mt-3 max-w-lg text-muted">Create a project, upload your manuscript, and see how your research looks through a panel’s eyes.</p>
        <Link href="/signup" className="btn relative mt-7 px-7 py-3 text-base">Create your account</Link>
      </section>
    </div>
  );
}
