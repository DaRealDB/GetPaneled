"use client";
import { useActionState, useState } from "react";
import { setMode } from "./mode-actions";

const OPTIONS = [
  {
    mode: "standard",
    title: "Standard Mode",
    tag: "No API key needed",
    body: "Practice with built-in research tools, a structured question bank, panel simulations, guided follow-ups, checklist scoring and readiness tracking. Everything stays on this computer.",
  },
  {
    mode: "ai",
    title: "AI-Enhanced Mode",
    tag: "Uses your own API key",
    body: "Connect Anthropic's Claude for manuscript-aware questions, adaptive follow-ups and written critiques of your answers. Anthropic bills you for usage. Content is sent only when you start an AI action.",
  },
] as const;

/** Mode picker used on first run and in Settings. Switching never deletes projects, sessions or a saved key. */
export function ModeForm({ current, aiAvailable, compact = false }: { current: string | null; aiAvailable: boolean; compact?: boolean }) {
  const [state, action, pending] = useActionState(setMode, undefined);
  const [m, setM] = useState(current ?? "standard");
  return (
    <form action={action} className="space-y-4">
      <div className={`grid gap-3 ${compact ? "" : "md:grid-cols-2"}`}>
        {OPTIONS.map((o) => (
          <label key={o.mode} className="relative flex cursor-pointer flex-col gap-2 rounded-xl border border-border p-4 transition has-[:checked]:border-accent has-[:checked]:bg-accent/10 hover:border-accent/50 has-[:focus-visible]:outline-2 has-[:focus-visible]:outline-offset-2 has-[:focus-visible]:outline-accent">
            <input type="radio" name="mode" value={o.mode} checked={m === o.mode} onChange={() => setM(o.mode)} className="sr-only" />
            <span className="flex flex-wrap items-center gap-2">
              <span className="font-medium">{o.title}</span>
              <span className="rounded-full border border-border px-2 py-0.5 text-xs text-muted">{o.tag}</span>
              {current === o.mode && <span className="rounded-full border border-emerald-400/40 bg-emerald-400/10 px-2 py-0.5 text-xs text-emerald-300">Current</span>}
            </span>
            <span className="text-sm text-muted">{o.body}</span>
            {o.mode === "ai" && !aiAvailable && <span className="text-xs text-amber-300">Needs an AI connection first: set it up in Settings → AI provider.</span>}
          </label>
        ))}
      </div>
      <div className="flex flex-wrap items-center gap-3">
        <button className="btn" disabled={pending || (m === current && current !== null)}>{pending ? "Saving…" : current === null ? "Continue" : "Switch mode"}</button>
        {state?.error && <p role="alert" className="text-sm text-danger">{state.error}</p>}
        {state?.ok && <p role="status" className="text-sm text-emerald-300">{state.ok}</p>}
      </div>
    </form>
  );
}
