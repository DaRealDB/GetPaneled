"use client";
import Link from "next/link";
import { useActionState } from "react";
import { PanelistAvatar } from "@/components/ui";
import { PANELISTS } from "@/lib/panel";
import type { FormState } from "./auth-actions";

export function AuthForm({ mode, action }: { mode: "login" | "signup"; action: (s: FormState, f: FormData) => Promise<FormState> }) {
  const [state, formAction, pending] = useActionState(action, undefined);
  const isSignup = mode === "signup";
  return (
    <div className="mx-auto grid max-w-4xl overflow-hidden rounded-3xl border border-border bg-surface/70 backdrop-blur md:grid-cols-2">
      <div className="relative hidden flex-col justify-between overflow-hidden bg-gradient-to-br from-accent/25 via-surface-2 to-background p-10 md:flex">
        <div className="grid-bg pointer-events-none absolute inset-0" aria-hidden />
        <div className="relative">
          <p className="text-xs font-medium uppercase tracking-[0.2em] text-accent-2">The panel is waiting</p>
          <p className="font-display mt-4 text-3xl font-semibold leading-tight">
            {isSignup ? "Rehearse the hardest questions before they matter." : "Pick up where you left off."}
          </p>
        </div>
        <div className="relative flex -space-x-2">
          {PANELISTS.map((p) => <PanelistAvatar key={p.id} id={p.id} />)}
        </div>
      </div>
      <div className="p-8 sm:p-10">
        <h1 className="font-display text-3xl font-semibold">{isSignup ? "Create your account" : "Welcome back"}</h1>
        <p className="mt-1 text-sm text-muted">{isSignup ? "Your projects stay private to you." : "Log in to continue preparing."}</p>
        <form action={formAction} className="mt-8 space-y-5">
          <div>
            <label htmlFor="email" className="label">Email</label>
            <input id="email" name="email" type="email" required autoComplete="email" className="input" placeholder="you@university.edu" />
          </div>
          <div>
            <label htmlFor="password" className="label">Password</label>
            <input id="password" name="password" type="password" required minLength={8}
              autoComplete={isSignup ? "new-password" : "current-password"} className="input" placeholder="At least 8 characters" />
          </div>
          {state?.error && <p role="alert" className="rounded-lg border border-danger/40 bg-danger/10 px-3 py-2 text-sm text-danger">{state.error}</p>}
          <button className="btn w-full py-3" disabled={pending}>{pending ? "Please wait…" : isSignup ? "Create account" : "Log in"}</button>
          {isSignup && (
            <p className="text-center text-xs text-muted">
              By creating an account you agree to the <Link href="/terms" className="underline hover:text-foreground">Terms of use</Link>. The{" "}
              <Link href="/privacy" className="underline hover:text-foreground">Privacy notice</Link> explains how your research is handled, including sending it to Anthropic’s Claude.
            </p>
          )}
        </form>
        <p className="mt-6 text-center text-sm text-muted">
          {isSignup ? "Already have an account? " : "New to GetPaneled? "}
          <Link href={isSignup ? "/login" : "/signup"} className="font-medium text-accent-2 hover:underline">{isSignup ? "Log in" : "Create one"}</Link>
        </p>
      </div>
    </div>
  );
}
