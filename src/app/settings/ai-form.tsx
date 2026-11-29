"use client";
import { useActionState, useState } from "react";
import { MODELS } from "@/lib/ai/models";
import { saveAISettings, testAI, type AIFormState } from "./ai-actions";

const MODEL_LABEL: Record<(typeof MODELS)[number], string> = {
  "claude-opus-5-5": "Claude Opus 5.5: best quality",
  "claude-sonnet-5-5": "Claude Sonnet 5.5: good quality, lower cost",
  "claude-haiku-5-5": "Claude Haiku 5.5: fastest, lowest cost",
};

function Status({ s }: { s: AIFormState }) {
  if (s?.error) return <p role="alert" className="text-sm text-danger">{s.error}</p>;
  if (s?.ok) return <p role="status" className="text-sm text-emerald-300">{s.ok}</p>;
  return null;
}

export function AISettingsForm({ provider, model, keyHint, cliFound }: { provider: string; model: string; keyHint: string | null; cliFound: boolean }) {
  const [state, action, pending] = useActionState(saveAISettings, undefined);
  const [test, runTest, testing] = useActionState(testAI, undefined);
  const [p, setP] = useState(provider);
  return (
    <div className="mt-4 space-y-4">
      <form action={action} className="space-y-4">
        <label className={`flex cursor-pointer gap-3 rounded-xl border p-4 ${p === "anthropic" ? "border-accent bg-accent/10" : "border-border"}`}>
          <input type="radio" name="provider" value="anthropic" checked={p === "anthropic"} onChange={() => setP("anthropic")} className="mt-1 accent-[var(--accent)]" />
          <span className="flex-1 space-y-3">
            <span className="block font-medium">Anthropic API key <span className="text-xs font-normal text-muted">(recommended)</span></span>
            <span className="block text-sm text-muted">
              Create a key at console.anthropic.com → API Keys. Anthropic bills you per use, at their published API prices. Cost depends on the model and how long your manuscript is.
            </span>
            {p === "anthropic" && (
              <>
                <span className="block">
                  <span className="label">API key</span>
                  <input name="apiKey" type="password" autoComplete="off" spellCheck={false} placeholder={keyHint ? `Saved (${keyHint}). Paste a new key to replace it.` : "sk-ant-…"} className="input" />
                </span>
                <span className="block">
                  <span className="label">Model</span>
                  <select name="model" defaultValue={model} className="input">
                    {MODELS.map((m) => <option key={m} value={m}>{MODEL_LABEL[m]}</option>)}
                  </select>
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
              Uses the Claude Code app you’re already signed in to. {cliFound ? "Found on this computer." : "Not found on this computer. Install Claude Code and sign in first."}
            </span>
          </span>
        </label>
        {p !== "anthropic" && <input type="hidden" name="model" value={model} />}
        {p !== "anthropic" && <input type="hidden" name="apiKey" value="" />}
        <div className="flex flex-wrap items-center gap-3">
          <button className="btn" disabled={pending}>{pending ? "Saving…" : "Save"}</button>
          <Status s={state} />
        </div>
      </form>
      <form action={runTest} className="flex flex-wrap items-center gap-3 border-t border-border pt-4">
        <button className="btn-ghost" disabled={testing}>{testing ? "Testing… (up to a minute)" : "Test the connection"}</button>
        <Status s={test} />
      </form>
    </div>
  );
}
