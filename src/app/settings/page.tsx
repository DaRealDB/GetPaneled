import { PageHeader } from "@/components/ui";
import { requireUser } from "@/lib/auth";
import { db } from "@/lib/db";
import { logoutEverywhere } from "../auth-actions";
import { DeleteAccountForm } from "./delete-account-form";
import { AISettingsForm } from "./ai-form";
import { aiConfig, aiReady } from "@/lib/ai/settings";
import { DESKTOP } from "@/lib/desktop";
import { existsSync } from "node:fs";

export default async function Settings() {
  const user = await requireUser();
  const [projects, sessions] = await Promise.all([
    db.researchProject.count({ where: { ownerId: user.id } }),
    db.session.count({ where: { userId: user.id, expiresAt: { gt: new Date() } } }),
  ]);
  if (DESKTOP) {
    const c = aiConfig();
    return (
      <div className="mx-auto max-w-2xl space-y-6">
        <PageHeader eyebrow="Settings" title="Settings" />
        <section id="ai" className={`card ${aiReady() ? "" : "border-amber-400/50"}`}>
          <h2 className="font-medium">AI connection</h2>
          <p className="mt-1 text-sm text-muted">GetPaneled uses Claude to read your manuscript, ask questions and give feedback. Choose how it connects.</p>
          <AISettingsForm provider={c.provider} model={c.model} keyHint={c.apiKey ? `…${c.apiKey.slice(-4)}` : null} cliFound={c.cliPath === "claude" || existsSync(c.cliPath)} />
        </section>
        <section className="card">
          <h2 className="font-medium">Your data</h2>
          <ul className="mt-2 list-disc space-y-1 pl-5 text-sm text-muted">
            <li>{projects} project{projects === 1 ? "" : "s"}. Everything is stored on this computer{process.env.GP_DATA_DIR ? <> in <code className="break-all text-foreground">{process.env.GP_DATA_DIR}</code></> : null}.</li>
            <li>Manuscript text, slides, transcripts and answers are sent to Claude (Anthropic) to generate analyses and questions.</li>
            <li>Delete any manuscript, recording, session or project from its page. Uninstalling the app keeps your data; delete the folder above to remove it.</li>
          </ul>
          <p className="mt-3 text-sm"><a href="/privacy" className="text-accent-2 underline">Privacy notice</a> · <a href="/terms" className="text-accent-2 underline">Terms of use</a></p>
        </section>
      </div>
    );
  }
  return (
    <div className="mx-auto max-w-2xl space-y-6">
      <PageHeader eyebrow="Settings" title="Your account" />
      <section className="card">
        <h2 className="font-medium">Account</h2>
        <p className="mt-1 text-sm text-muted">{user.email} · {projects} project{projects === 1 ? "" : "s"}</p>
      </section>
      <section className="card">
        <h2 className="font-medium">Sessions</h2>
        <p className="mt-1 text-sm text-muted">You’re signed in on {sessions} device{sessions === 1 ? "" : "s"} or browser{sessions === 1 ? "" : "s"}.</p>
        <form action={logoutEverywhere} className="mt-4"><button className="btn-ghost">Log out everywhere</button></form>
      </section>
      <section className="card">
        <h2 className="font-medium">Privacy</h2>
        <ul className="mt-2 list-disc space-y-1 pl-5 text-sm text-muted">
          <li>Your projects, manuscripts, recordings and reports are private to your account.</li>
          <li>Manuscript text, slides, transcripts and answers are sent to Claude (Anthropic) to generate analyses and questions.</li>
          <li>Live transcription in Chrome or Edge sends microphone audio to the browser’s speech service.</li>
          <li>You can delete any manuscript, recording, session, or project from its page, or everything below.</li>
        </ul>
        <p className="mt-3 text-sm"><a href="/privacy" className="text-accent-2 underline">Full privacy notice</a></p>
      </section>
      <section className="card border-danger/40">
        <h2 className="font-medium text-danger">Delete account</h2>
        <p className="mt-1 text-sm text-muted">Permanently deletes your account, every project, uploaded file, recording, session, and report. This cannot be undone.</p>
        <DeleteAccountForm />
      </section>
    </div>
  );
}
