"use client";
import { useActionState, useState } from "react";
import { MODELS } from "@/lib/ai/models";
import { removeApiKey, saveAISettings, testAI, type AIFormState } from "./ai-actions";

const MODEL_LABEL: Record<(typeof MODELS)[number], string> = {
  "claude-opus-5-5": "Claude Opus 5.5: most capable, highest cost per request",
  "claude-sonnet-5-5": "Claude Sonnet 5.5: balanced capability and cost",
  "claude-haiku-5-5": "Claude Haiku 5.5: fastest, lowest cost",
};

function Status({ s }: { s: AIFormState }) {
  if (s?.error) return <p role="alert" className="text-sm text-danger">{s.error}</p>;
  if (s?.ok) return <p role="status" className="text-sm text-emerald-300">{s.ok}</p>;
  return null;
}

type Props = { provider: string; model: string; keyConfigured: boolean; secureStore: boolean; secureReason?: string; cliFound: boolean; lastOk: string | null };

export function AISettingsForm({ provider, model, keyConfigured, secureStore, secureReason, cliFound, lastOk }: Props) {
  const [state, action, pending] = useActionState(saveAISettings, undefined);
  const [test, runTest, testing] = useActionState(testAI, undefined);
  const [removed, runRemove, removing] = useActionState(removeApiKey, undefined);
  const [p, setP] = useState(provider);
  const [show, setShow] = useState(false);
  return (
    <div className="mt-4 space-y-4">
      <form action={action} className="space-y-4">
        <label className={`flex cursor-pointer gap-3 rounded-xl border p-4 ${p === "anthropic" ? "border-accent bg-accent/10" : "border-border"}`}>
          <input type="radio" name="provider" value="anthropic" checked={p === "anthropic"} onChange={() => setP("anthropic")} className="mt-1 accent-[var(--accent)]" />
          <span className="flex-1 space-y-3">
            <span className="block font-medium">Anthropic API key</span>
            <span className="block text-sm text-muted">
              Create a key at console.anthropic.com → API Keys. Anthropic bills you per request at its published prices, which depend on the model and how
              much text is sent. GetPaneled can’t estimate the cost in advance.
            </span>
            {p === "anthropic" && (
              <>
                <span className="block text-sm">
                  {keyConfigured ? <span className="text-emerald-300">● API key configured</span> : <span className="text-amber-300">○ No API key saved</span>}
                  {lastOk && <span className="text-muted"> · last successful check {lastOk}</span>}
                </span>
                {!secureStore && <span className="block rounded-lg border border-amber-400/40 bg-amber-400/10 p-3 text-sm text-amber-200">{secureReason ?? "No secure credential store is available, so a key can't be saved."}</span>}
                <span className="block">
                  <span className="label">{keyConfigured ? "Replace the key" : "API key"}</span>
                  <span className="flex gap-2">
                    <input name="apiKey" type={show ? "text" : "password"} autoComplete="off" spellCheck={false} placeholder="sk-ant-…" className="input" disabled={!secureStore} />
                    <button type="button" className="btn-ghost shrink-0 px-3" onClick={() => setShow((v) => !v)} aria-pressed={show}>{show ? "Hide" : "Show"}</button>
                  </span>
                  <span className="mt-1 block text-xs text-muted">Stored encrypted by your operating system’s credential store. The saved key is never shown again.</span>
                </span>
                <span className="block">
                  <span className="label">Model</span>
                  <select name="model" defaultValue={model} className="input">
                    {MODELS.map((m) => <option key={m} value={m}>{MODEL_LABEL[m]}{m === MODELS[0] ? " (default)" : ""}</option>)}
                  </select>
                  <span className="mt-1 block text-xs text-muted">Quality, speed and price differ by model and can change. GetPaneled always uses the model you pick and never switches it silently.</span>
                </span>
              </>
            )}
          </span>
        </label>
        <label className={`flex cursor-pointer gap-3 rounded-xl border p-4 ${p === "claude-cli" ? "border-accent bg-accent/10" : "border-border"}`}>
          <input type="radio" name="provider" value="claude-cli" checked={p === "claude-cli"} onChange={() => setP("claude-cli")} className="mt-1 accent-[var(--accent)]" />
          <span className="flex-1">
            <span className="block font-medium">Claude Code on this computer</span>
            <span className="mt-1 block text-sm text-muted">
              Uses the Claude Code app you’re signed in to, under your Claude account’s terms. {cliFound ? "Found on this computer." : "Not found on this computer. Install Claude Code and sign in first."}
            </span>
          </span>
        </label>
        {p !== "anthropic" && <input type="hidden" name="apiKey" value="" />}
        <div className="flex flex-wrap items-center gap-3">
          <button className="btn" disabled={pending}>{pending ? "Saving…" : "Save"}</button>
          <Status s={state} />
        </div>
      </form>
      <div className="flex flex-wrap items-center gap-3 border-t border-border pt-4">
        <form action={runTest}><button className="btn-ghost" disabled={testing}>{testing ? "Checking… (up to a minute)" : "Validate connection"}</button></form>
        {p === "anthropic" && keyConfigured && (
          <form action={runRemove} onSubmit={(e) => { if (!confirm("Remove the saved API key? Your projects and sessions stay.")) e.preventDefault(); }}>
            <button className="btn-danger" disabled={removing}>{removing ? "Removing…" : "Remove key"}</button>
          </form>
        )}
        <Status s={test} />
        <Status s={removed} />
      </div>
    </div>
  );
}
