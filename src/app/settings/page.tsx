import { PageHeader } from "@/components/ui";
import { requireUser } from "@/lib/auth";
import { db } from "@/lib/db";
import { logoutEverywhere } from "../auth-actions";
import { DeleteAccountForm } from "./delete-account-form";
import { AISettingsForm } from "./ai-form";
import { ModeForm } from "../mode-form";
import { aiConfig, aiReady, cliInstalled } from "@/lib/ai/settings";
import { vaultStatus } from "@/lib/ai/vault";
import { aiIdentity } from "@/lib/ai/provider";
import { DESKTOP } from "@/lib/desktop";
import { effectiveMode, MODE_LABEL } from "@/lib/mode";
import { fmtDateTime } from "@/lib/format";

const TASK_LABEL: Record<string, string> = {
  manuscript_profile: "Manuscript analysis", defense_turn: "Defense question/evaluation", assist: "Hint or clarification",
  presentation: "Presentation review", connection_test: "Connection check",
};

export default async function Settings() {
  const user = await requireUser();
  const [projects, sessions, ready, usage] = await Promise.all([
    db.researchProject.count({ where: { ownerId: user.id } }),
    db.session.count({ where: { userId: user.id, expiresAt: { gt: new Date() } } }),
    aiReady(),
    db.aIUsageEvent.findMany({ where: { userId: user.id }, orderBy: { createdAt: "desc" }, take: 8 }),
  ]);
  const mode = effectiveMode(user.mode);
  const modeSection = (
    <section id="mode" className="card">
      <h2 className="font-medium">Usage mode</h2>
      <p className="mt-1 text-sm text-muted">
        Currently: <span className="text-foreground">{mode === "ai" ? `${MODE_LABEL.ai} · ${aiIdentity().label}` : MODE_LABEL.standard}</span>. Switching keeps every project, session and report;
        it only changes how new work runs.
      </p>
      <div className="mt-4"><ModeForm current={user.mode} aiAvailable={ready} /></div>
    </section>
  );
  if (DESKTOP) {
    const c = aiConfig();
    const vault = await vaultStatus();
    const lastOk = await db.aIUsageEvent.findFirst({ where: { userId: user.id, task: "connection_test", status: "ok" }, orderBy: { createdAt: "desc" } });
    return (
      <div className="mx-auto max-w-2xl space-y-6">
        <PageHeader eyebrow="Settings" title="Settings" />
        {modeSection}
        <details id="ai" className="card group" open={mode === "ai" || !ready}>
          <summary className="flex cursor-pointer list-none items-center justify-between gap-3">
            <span>
              <span className="block font-medium">AI provider {ready ? <span className="text-sm font-normal text-emerald-300">· connected</span> : <span className="text-sm font-normal text-muted">· not set up</span>}</span>
              <span className="text-sm text-muted">Only needed for AI-Enhanced Mode. Standard Mode never uses it.</span>
            </span>
            <span className="text-sm text-accent-2 group-open:hidden">Show</span>
            <span className="hidden text-sm text-accent-2 group-open:inline">Hide</span>
          </summary>
          <AISettingsForm
            provider={c.provider} model={c.model} keyConfigured={vault.configured} secureStore={vault.secure} secureReason={vault.reason}
            cliFound={cliInstalled()} lastOk={lastOk ? fmtDateTime(lastOk.createdAt) : null}
          />
        </details>
        {usage.length > 0 && (
          <section className="card">
            <h2 className="font-medium">Recent AI requests</h2>
            <p className="mt-1 text-xs text-muted">Logged on this computer: what ran, on which model, and token counts when the provider reports them. Never the content or your key.</p>
            <ul className="mt-3 divide-y divide-border text-sm">
              {usage.map((u) => (
                <li key={u.id} className="flex flex-wrap justify-between gap-2 py-2">
                  <span>{TASK_LABEL[u.task] ?? u.task} <span className="text-muted">· {u.provider} {u.model}</span></span>
                  <span className="text-muted">
                    {u.status === "ok" ? (u.inputTokens != null ? `${u.inputTokens.toLocaleString()} in / ${(u.outputTokens ?? 0).toLocaleString()} out tokens` : "ok") : <span className="text-danger">failed</span>} · {fmtDateTime(u.createdAt)}
                  </span>
                </li>
              ))}
            </ul>
          </section>
        )}
        <section className="card">
          <h2 className="font-medium">Your data</h2>
          <ul className="mt-2 list-disc space-y-1 pl-5 text-sm text-muted">
            <li>{projects} project{projects === 1 ? "" : "s"}. Everything is stored on this computer{process.env.GP_DATA_DIR ? <> in <code className="break-all text-foreground">{process.env.GP_DATA_DIR}</code></> : null}.</li>
            <li>Standard Mode sends nothing anywhere. In AI-Enhanced Mode, manuscript text, slides, transcripts and answers go to the AI provider only when you start an AI action.</li>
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
      {modeSection}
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
