"use client";
import { useActionState, useEffect, useRef, useState } from "react";
import { DictateButton } from "@/components/speech";
import { PanelistAvatar } from "@/components/ui";
import { DIFFICULTY, STRICTNESS } from "@/lib/defense/rubric";
import { DEFAULT_PANEL, PANELISTS, type PanelistId } from "@/lib/panel";
import type { ActionState } from "./actions";

type Action = (s: ActionState, f: FormData) => Promise<ActionState>;

function ErrorText({ state }: { state: ActionState }) {
  return state?.error ? <p role="alert" className="rounded-lg border border-danger/40 bg-danger/10 px-3 py-2 text-sm text-danger">{state.error}</p> : null;
}

function LevelPicker({ name, title, levels, initial }: { name: string; title: string; levels: readonly { name: string; desc: string }[]; initial: number }) {
  const [v, setV] = useState(initial);
  return (
    <fieldset>
      <legend className="label">{title}</legend>
      <div className="grid grid-cols-5 gap-1.5">
        {levels.map((l, i) => (
          <label key={l.name} className={`cursor-pointer rounded-lg border p-2 text-center text-xs transition has-[:focus-visible]:outline-2 has-[:focus-visible]:outline-offset-2 has-[:focus-visible]:outline-accent ${v === i + 1 ? "border-accent bg-accent/15 text-foreground" : "border-border text-muted hover:border-accent/50"}`}>
            <input type="radio" name={name} value={i + 1} checked={v === i + 1} onChange={() => setV(i + 1)} className="sr-only" />
            <span className="block font-mono text-sm">{i + 1}</span>
            <span className="leading-tight">{l.name}</span>
          </label>
        ))}
      </div>
      <p className="mt-2 text-sm text-muted">{levels[v - 1].desc}</p>
    </fieldset>
  );
}

function Choice({ name, options, initial }: { name: string; options: [string, string][]; initial: string }) {
  const [v, setV] = useState(initial);
  return (
    <div className="flex flex-wrap gap-1.5">
      {options.map(([value, label]) => (
        <label key={value} className={`cursor-pointer rounded-lg border px-3 py-1.5 text-sm transition has-[:focus-visible]:outline-2 has-[:focus-visible]:outline-offset-2 has-[:focus-visible]:outline-accent ${v === value ? "border-accent bg-accent/15" : "border-border text-muted hover:border-accent/50"}`}>
          <input type="radio" name={name} value={value} checked={v === value} onChange={() => setV(value)} className="sr-only" />
          {label}
        </label>
      ))}
    </div>
  );
}

const ALL_PANEL = PANELISTS.map((p) => p.id);
const PRESETS = [
  { id: "quick", name: "Quick practice", desc: "3 questions from a supportive panel. Good for a first try.", panel: ["chair", "method"] as PanelistId[], difficulty: 2, strictness: 1, questions: "3", timer: "0" },
  { id: "mock", name: "Mock defense", desc: "5 questions from a typical three-person panel.", panel: DEFAULT_PANEL, difficulty: 3, strictness: 3, questions: "5", timer: "0" },
  { id: "tough", name: "Tough panel", desc: "8 harder questions, all five panelists, strict follow-ups, 3-minute timer.", panel: ALL_PANEL, difficulty: 4, strictness: 4, questions: "8", timer: "180" },
] as const;

export function SetupForm({ action }: { action: Action }) {
  const [state, formAction, pending] = useActionState(action, undefined);
  const [presetId, setPresetId] = useState<(typeof PRESETS)[number]["id"]>("mock");
  const preset = PRESETS.find((x) => x.id === presetId)!;
  return (
    <form action={formAction} className="space-y-8">
      <fieldset className="card">
        <legend className="sr-only">Format</legend>
        <h2 className="font-display text-xl font-semibold">Pick a format</h2>
        <p className="mt-1 text-sm text-muted">Start with a ready-made setup. You can fine-tune everything below.</p>
        <div className="mt-5 grid gap-3 md:grid-cols-3">
          {PRESETS.map((x) => (
            <label key={x.id} className="relative flex cursor-pointer flex-col gap-3 rounded-xl border border-border p-4 transition has-[:focus-visible]:outline-2 has-[:focus-visible]:outline-offset-2 has-[:focus-visible]:outline-accent has-[:checked]:border-accent has-[:checked]:bg-accent/10 hover:border-accent/50">
              <input type="radio" name="preset" value={x.id} checked={presetId === x.id} onChange={() => setPresetId(x.id)} className="sr-only" />
              <span className="font-medium">{x.name}</span>
              <span className="text-sm text-muted">{x.desc}</span>
              <span className="mt-auto flex -space-x-2">{x.panel.map((id) => <PanelistAvatar key={id} id={id} size="sm" />)}</span>
            </label>
          ))}
        </div>
      </fieldset>

      <details className="card group">
        <summary className="flex cursor-pointer list-none items-center justify-between gap-3">
          <span>
            <span className="block font-medium">Customize</span>
            <span className="text-sm text-muted">Panel members, difficulty, strictness, number of questions, feedback, timer and hints</span>
          </span>
          <span className="text-sm text-accent-2 group-open:hidden">Show</span>
          <span className="hidden text-sm text-accent-2 group-open:inline">Hide</span>
        </summary>
        {/* Re-mounted per preset so every control picks up the preset's values. Closed <details> still submits its inputs. */}
        <div key={preset.id} className="mt-6 space-y-8">
          <fieldset>
            <legend className="font-display text-lg font-semibold">Your panel</legend>
            <p className="mt-1 text-sm text-muted">Each examiner questions differently. Everyone is held to the same fair standard.</p>
            <div className="mt-4 grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
              {PANELISTS.map((p) => (
                <label key={p.id} className="group/p relative flex cursor-pointer gap-3 rounded-xl border border-border p-4 transition has-[:checked]:border-accent has-[:checked]:bg-accent/10 hover:border-accent/50">
                  <input type="checkbox" name="panelistIds" value={p.id} defaultChecked={(preset.panel as readonly string[]).includes(p.id)} className="peer absolute right-3 top-3 h-4 w-4 accent-[var(--accent)]" />
                  <PanelistAvatar id={p.id} />
                  <span className="pr-5">
                    <span className="block text-sm font-medium">{p.name}</span>
                    <span className="mt-0.5 block text-xs text-muted">{p.focus}</span>
                  </span>
                </label>
              ))}
            </div>
          </fieldset>

          <div className="grid gap-8 lg:grid-cols-2">
            <LevelPicker name="difficulty" title="Difficulty: how hard the questions are" levels={DIFFICULTY} initial={preset.difficulty} />
            <LevelPicker name="strictness" title="Strictness: how hard the panel pushes back" levels={STRICTNESS} initial={preset.strictness} />
          </div>

          <div className="grid gap-6 sm:grid-cols-2">
            <div>
              <p className="label">Main questions</p>
              <Choice name="questionCount" initial={preset.questions} options={[["3", "3 · quick"], ["5", "5"], ["8", "8"], ["12", "12 · full"]]} />
              <p className="mt-2 text-xs text-muted">Follow-ups are extra, based on your answers.</p>
            </div>
            <div>
              <p className="label">Feedback</p>
              <Choice name="feedbackMode" initial="each" options={[["each", "After each answer"], ["end", "Only at the end"]]} />
            </div>
            <div>
              <p className="label">Answer timer (soft)</p>
              <Choice name="timeLimitSec" initial={preset.timer} options={[["0", "Off"], ["60", "1 min"], ["120", "2 min"], ["180", "3 min"], ["300", "5 min"]]} />
            </div>
            <div>
              <p className="label">Help</p>
              <label className="flex items-center gap-2 text-sm">
                <input type="checkbox" name="allowHints" defaultChecked className="h-4 w-4 accent-[var(--accent)]" /> Allow hints
              </label>
              <p className="mt-2 text-xs text-muted">You can always ask a panelist to clarify a question.</p>
            </div>
          </div>
        </div>
      </details>

      <div className="card">
        <LevelPicker name="confidence" title="Before you start: how prepared do you feel?" initial={3}
          levels={["Not at all", "A little", "Somewhat", "Mostly", "Very"].map((n) => ({ name: n, desc: "We’ll compare this with how the session goes. It isn’t scored." }))} />
      </div>

      <ErrorText state={state} />
      <button className="btn w-full py-3.5 text-base sm:w-auto sm:px-10" disabled={pending}>
        {pending ? "Convening the panel… (about 20–40 s)" : "Enter the defense room"}
      </button>
    </form>
  );
}

function Timer({ limit }: { limit: number }) {
  const [left, setLeft] = useState(limit);
  useEffect(() => {
    const t = setInterval(() => setLeft((x) => x - 1), 1000);
    return () => clearInterval(t);
  }, []);
  const over = left < 0;
  const mm = Math.floor(Math.abs(left) / 60);
  const ss = String(Math.abs(left) % 60).padStart(2, "0");
  return (
    <span role="timer" aria-label="Time remaining" className={`font-mono text-sm ${over ? "text-amber-300" : left <= 15 ? "text-amber-200" : "text-muted"}`}>
      {over ? `+${mm}:${ss} over` : `${mm}:${ss}`}
    </span>
  );
}

export function AnswerForm({ action, turnId, timeLimitSec }: { action: Action; turnId: string; timeLimitSec: number | null }) {
  const [state, formAction, pending] = useActionState(action, undefined);
  const [text, setText] = useState("");
  const box = useRef<HTMLTextAreaElement>(null);
  useEffect(() => box.current?.focus(), [turnId]);
  return (
    <form action={formAction} className="space-y-3">
      <input type="hidden" name="turnId" value={turnId} />
      <div className="flex items-center justify-between">
        <label htmlFor="answer" className="label mb-0">Your answer</label>
        {timeLimitSec ? <Timer key={turnId} limit={timeLimitSec} /> : null}
      </div>
      <textarea ref={box} id="answer" name="answer" rows={7} maxLength={6000} value={text} onChange={(e) => setText(e.target.value)} disabled={pending}
        onKeyDown={(e) => { if (e.key === "Enter" && (e.ctrlKey || e.metaKey)) e.currentTarget.form?.requestSubmit(); }}
        placeholder="Answer as you would to the panel. Explain your reasoning in your own words."
        className="input min-h-40 resize-y text-base leading-relaxed" />
      <ErrorText state={state} />
      <DictateButton disabled={pending} onText={(t) => setText((x) => (x ? `${x} ${t}` : t).slice(0, 6000))} />
      <div className="flex flex-wrap items-center justify-between gap-3">
        <span className="text-xs text-muted">{text.length.toLocaleString()} / 6,000 · Ctrl+Enter to submit · spoken answers can be edited before you submit</span>
        <button className="btn px-6" disabled={pending || !text.trim()}>{pending ? "The panel is deliberating…" : "Submit answer"}</button>
      </div>
      {pending && (
        <div role="status" className="flex items-center gap-3 rounded-xl border border-border bg-background/60 p-3 text-sm text-muted">
          <span className="flex gap-1" aria-hidden>
            {[0, 1, 2].map((i) => <span key={i} className="h-1.5 w-1.5 animate-pulse rounded-full bg-accent" style={{ animationDelay: `${i * 200}ms` }} />)}
          </span>
          Evaluating your answer and preparing the next question. This usually takes 20–40 seconds.
        </div>
      )}
    </form>
  );
}

export function AssistButton({ action, label }: { action: (s: ActionState) => Promise<ActionState>; label: string }) {
  const [state, formAction, pending] = useActionState(action, undefined);
  return (
    <form action={formAction} className="inline">
      <button className="btn-ghost px-3 py-1.5 text-sm" disabled={pending}>{pending ? "…" : label}</button>
      {state?.error && <span role="alert" className="ml-2 text-xs text-danger">{state.error}</span>}
    </form>
  );
}

export function RetryPanel({ action }: { action: (s: ActionState) => Promise<ActionState> }) {
  const [state, formAction, pending] = useActionState(action, undefined);
  return (
    <form action={formAction} className="space-y-3">
      <ErrorText state={state} />
      <button className="btn" disabled={pending}>{pending ? "Contacting the panel…" : "Retry"}</button>
    </form>
  );
}
