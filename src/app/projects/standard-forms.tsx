"use client";
import { useActionState, useEffect, useRef, useState } from "react";
import { DictateButton } from "@/components/speech";
import type { ActionState } from "./actions";
import { ErrorText, Timer } from "./defense-forms";

type Action = (s: ActionState, f: FormData) => Promise<ActionState>;

/** Answer a Standard question: write an answer, or say "I don't know", or skip. Nothing is judged automatically. */
export function StandardAnswerForm({ action, turnId, followup, timeLimitSec }: { action: Action; turnId: string; followup: boolean; timeLimitSec: number | null }) {
  const [state, formAction, pending] = useActionState(action, undefined);
  const [text, setText] = useState("");
  const box = useRef<HTMLTextAreaElement>(null);
  useEffect(() => box.current?.focus(), [turnId]);
  return (
    <form action={formAction} className="space-y-3">
      <div className="flex items-center justify-between">
        <label htmlFor="answer" className="label mb-0">Your answer</label>
        {timeLimitSec ? <Timer key={turnId} limit={timeLimitSec} /> : null}
      </div>
      <textarea ref={box} id="answer" name="answer" rows={6} maxLength={6000} value={text} onChange={(e) => setText(e.target.value)} disabled={pending}
        placeholder="Answer as you would to the panel. Writing it out helps you notice gaps."
        className="input min-h-36 resize-y text-base leading-relaxed" />
      <DictateButton disabled={pending} onText={(t) => setText((x) => (x ? `${x} ${t}` : t).slice(0, 6000))} />
      {followup && (
        <label className="flex items-center gap-2 text-sm">
          <input type="checkbox" name="covered" className="h-4 w-4 accent-[var(--accent)]" /> My answer covered what this follow-up asked
        </label>
      )}
      <ErrorText state={state} />
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap gap-2">
          <button name="outcome" value="dont_know" className="btn-ghost px-3 py-1.5 text-sm" disabled={pending}>I don’t know</button>
          <button name="outcome" value="skipped" className="btn-ghost px-3 py-1.5 text-sm" disabled={pending}>Skip</button>
        </div>
        <button name="outcome" value="answered" className="btn px-6" disabled={pending || !text.trim()}>{followup ? "Submit" : "Submit, then self-check"}</button>
      </div>
    </form>
  );
}

/** The student ticks which expected elements their answer included. This checklist is the Standard score. */
export function SelfCheckForm({ action, elements }: { action: Action; elements: { text: string; dim: string }[] }) {
  const [state, formAction, pending] = useActionState(action, undefined);
  return (
    <form action={formAction} className="space-y-4">
      <fieldset>
        <legend className="font-medium">Which of these did your answer include?</legend>
        <p className="mt-1 text-sm text-muted">Be honest: this checklist is your practice score, and anything you leave unticked may get a follow-up question.</p>
        <ul className="mt-4 space-y-2">
          {elements.map((e, i) => (
            <li key={i}>
              <label className="flex cursor-pointer items-start gap-3 rounded-lg border border-border p-3 transition hover:border-accent/50 has-[:checked]:border-emerald-400/50 has-[:checked]:bg-emerald-400/5">
                <input type="checkbox" name="covered" value={i} className="mt-0.5 h-4 w-4 accent-[var(--accent)]" />
                <span className="flex-1 text-sm">{e.text}<span className="ml-2 text-xs text-muted">{e.dim}</span></span>
              </label>
            </li>
          ))}
        </ul>
      </fieldset>
      <ErrorText state={state} />
      <button className="btn" disabled={pending}>{pending ? "Saving…" : "Save and continue"}</button>
    </form>
  );
}

type ReviewItem = { turnId: string; ord: number; question: string; answer: string | null; elements: string[]; covered: number[]; comment: string };

/** A classmate or adviser, sitting at this computer, marks each answer against the same checklist. */
export function ReviewForm({ action, items, reviewer }: { action: Action; items: ReviewItem[]; reviewer: string }) {
  const [state, formAction, pending] = useActionState(action, undefined);
  return (
    <form action={formAction} className="space-y-6">
      <div className="card">
        <label htmlFor="reviewer" className="label">Reviewer’s name and role</label>
        <input id="reviewer" name="reviewer" defaultValue={reviewer} maxLength={80} required placeholder="e.g. Ms. Reyes, adviser" className="input max-w-md" />
        <p className="mt-2 text-xs text-muted">Shown on the report as the source of these scores. Reviewer scores are kept separate from the student’s self-check.</p>
      </div>
      {items.map((it) => (
        <fieldset key={it.turnId} className="card space-y-3">
          <input type="hidden" name="turnId" value={it.turnId} />
          <legend className="sr-only">Question {it.ord}</legend>
          <p className="text-xs text-muted">Question #{it.ord}</p>
          <p className="font-medium leading-snug">{it.question}</p>
          <div className="rounded-lg border border-border bg-background/50 p-3 text-sm whitespace-pre-line">{it.answer ?? <span className="italic text-muted">No written answer</span>}</div>
          <p className="text-sm text-muted">Tick what the answer actually covered:</p>
          <ul className="space-y-1.5">
            {it.elements.map((e, i) => (
              <li key={i}>
                <label className="flex items-start gap-2 text-sm">
                  <input type="checkbox" name={`covered:${it.turnId}`} value={i} defaultChecked={it.covered.includes(i)} className="mt-0.5 h-4 w-4 accent-[var(--accent)]" /> {e}
                </label>
              </li>
            ))}
          </ul>
          <label className="block">
            <span className="label">Comment (optional)</span>
            <textarea name={`comment:${it.turnId}`} defaultValue={it.comment} rows={2} maxLength={1000} className="input" />
          </label>
        </fieldset>
      ))}
      <ErrorText state={state} />
      <button className="btn" disabled={pending}>{pending ? "Saving…" : "Save review"}</button>
    </form>
  );
}
