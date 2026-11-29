"use client";
import { useActionState, useRef, useState } from "react";
import { Icon } from "@/components/ui";
import type { ActionState } from "./actions";

type Action = (s: ActionState, f: FormData) => Promise<ActionState>;

function Status({ state }: { state: ActionState }) {
  if (state?.error) return <p role="alert" className="rounded-lg border border-danger/40 bg-danger/10 px-3 py-2 text-sm text-danger">{state.error}</p>;
  if (state?.ok) return <p role="status" className="rounded-lg border border-emerald-400/30 bg-emerald-400/10 px-3 py-2 text-sm text-emerald-300">{state.ok}</p>;
  return null;
}

export function CreateProjectForm({ action }: { action: Action }) {
  const [state, formAction, pending] = useActionState(action, undefined);
  return (
    <form action={formAction} className="card space-y-5 lg:sticky lg:top-24">
      <div className="flex items-center gap-3">
        <span className="flex h-10 w-10 items-center justify-center rounded-xl bg-accent/15 text-accent-2"><Icon name="plus" /></span>
        <div>
          <h2 className="font-medium">New research project</h2>
          <p className="text-xs text-muted">One project per thesis or study</p>
        </div>
      </div>
      <div>
        <label htmlFor="title" className="label">Research title</label>
        <input id="title" name="title" required maxLength={300} className="input" placeholder="e.g. Effects of peer tutoring on…" />
      </div>
      <div>
        <label htmlFor="defenseType" className="label">Defense type</label>
        <select id="defenseType" name="defenseType" className="input" defaultValue="THESIS">
          <option value="THESIS">Thesis</option>
          <option value="CAPSTONE">Capstone</option>
          <option value="DISSERTATION">Dissertation</option>
          <option value="RESEARCH">Research defense</option>
        </select>
      </div>
      <Status state={state} />
      <button className="btn w-full" disabled={pending}>{pending ? "Creating…" : "Create project"}</button>
    </form>
  );
}

export function RenameForm({ action, title }: { action: Action; title: string }) {
  const [state, formAction, pending] = useActionState(action, undefined);
  return (
    <form action={formAction} className="flex flex-wrap items-end gap-2">
      <div className="min-w-0 flex-1">
        <label htmlFor="title" className="label">Project title</label>
        <input id="title" name="title" defaultValue={title} required maxLength={300} className="input" />
      </div>
      <button className="btn-ghost" disabled={pending}>Rename</button>
      <div className="w-full"><Status state={state} /></div>
    </form>
  );
}

export function UploadForm({ action, replacing, aiLabel }: { action: Action; replacing?: boolean; aiLabel?: string | null }) {
  const [state, formAction, pending] = useActionState(action, undefined);
  const [fileName, setFileName] = useState<string | null>(null);
  const [drag, setDrag] = useState(false);
  const input = useRef<HTMLInputElement>(null);

  return (
    <form action={formAction} className="space-y-4">
      <label
        htmlFor="file"
        onDragOver={(e) => { e.preventDefault(); setDrag(true); }}
        onDragLeave={() => setDrag(false)}
        onDrop={(e) => {
          e.preventDefault();
          setDrag(false);
          if (input.current && e.dataTransfer.files.length) {
            input.current.files = e.dataTransfer.files;
            setFileName(e.dataTransfer.files[0].name);
          }
        }}
        className={`flex cursor-pointer flex-col items-center justify-center rounded-2xl border-2 border-dashed px-6 py-10 text-center transition has-[:focus-visible]:outline-2 has-[:focus-visible]:outline-offset-2 has-[:focus-visible]:outline-accent ${
          drag ? "border-accent bg-accent/10" : "border-border hover:border-accent/60 hover:bg-surface-2/50"
        }`}
      >
        <span className="flex h-12 w-12 items-center justify-center rounded-xl bg-accent/15 text-accent-2"><Icon name="upload" className="h-6 w-6" /></span>
        <span className="mt-4 font-medium">{fileName ?? (replacing ? "Drop a new version here" : "Drop your manuscript here")}</span>
        <span className="mt-1 text-sm text-muted">{fileName ? "Ready to upload" : "or click to browse · PDF or DOCX · up to 25 MB"}</span>
        <input ref={input} id="file" name="file" type="file" required accept=".pdf,.docx" className="sr-only"
          onChange={(e) => setFileName(e.target.files?.[0]?.name ?? null)} />
      </label>
      <p className="flex items-start gap-2 text-xs text-muted">
        <Icon name="shield" className="mt-0.5 h-4 w-4 shrink-0 text-emerald-300" />
        Remove personal or confidential participant information first. Files are private to your account.
        {aiLabel ? " The text is sent to the AI provider only if you tick the box below." : " In Standard Mode the file is read on this computer and nothing is sent anywhere."}
      </p>
      {aiLabel && (
        <label className="flex items-start gap-2 rounded-lg border border-accent/30 bg-accent/5 p-3 text-sm">
          <input type="checkbox" name="analyzeWithAI" defaultChecked className="mt-0.5 h-4 w-4 accent-[var(--accent)]" />
          <span>
            <span className="font-medium">Also analyze with AI ({aiLabel})</span>
            <span className="block text-xs text-muted">Sends the extracted manuscript text to the provider, which may charge your account. Untick to build the profile from section headings only.</span>
          </span>
        </label>
      )}
      <Status state={state} />
      <button className="btn w-full sm:w-auto" disabled={pending || !fileName}>{pending ? "Uploading…" : "Upload"}</button>
    </form>
  );
}

export function ConfirmButton({ label, confirmText, className = "btn-danger" }: { label: string; confirmText: string; className?: string }) {
  return (
    <button className={className} onClick={(e) => { if (!confirm(confirmText)) e.preventDefault(); }}>
      {label}
    </button>
  );
}

export function ProfileEditor({ action, fields, researchType, researchTypes }: { action: Action; fields: { key: string; label: string; value: string }[]; researchType?: string; researchTypes?: Record<string, string> }) {
  const [state, formAction, pending] = useActionState(action, undefined);
  return (
    <form action={formAction} className="space-y-5">
      {researchTypes && (
        <div>
          <label htmlFor="researchType" className="label">Research type (picks the Standard Mode questions that fit your study)</label>
          <select id="researchType" name="researchType" defaultValue={researchType ?? "other"} className="input">
            {Object.entries(researchTypes).map(([k, l]) => <option key={k} value={k}>{l}</option>)}
          </select>
        </div>
      )}
      {fields.map((f) => (
        <div key={f.key}>
          <label htmlFor={f.key} className="label">{f.label}</label>
          <textarea id={f.key} name={f.key} defaultValue={f.value} rows={3} maxLength={5000} className="input resize-y leading-relaxed" />
        </div>
      ))}
      <div className="sticky bottom-4 flex flex-wrap items-center gap-3 rounded-xl border border-border bg-surface-2/95 p-3 backdrop-blur">
        <button className="btn" disabled={pending}>{pending ? "Saving…" : "Save corrections"}</button>
        <div className="min-w-0 flex-1"><Status state={state} /></div>
      </div>
    </form>
  );
}
