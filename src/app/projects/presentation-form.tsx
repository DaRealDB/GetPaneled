"use client";
import { startTransition, useActionState, useEffect, useMemo, useRef, useState } from "react";
import { useDictation } from "@/components/speech";
import { Icon } from "@/components/ui";
import type { ActionState } from "./actions";

type Mode = "record" | "upload" | "type";
const fmt = (s: number) => `${Math.floor(s / 60)}:${String(s % 60).padStart(2, "0")}`;

export function PresentationForm({ action }: { action: (s: ActionState, f: FormData) => Promise<ActionState> }) {
  const [state, formAction, pending] = useActionState(action, undefined);
  const [mode, setMode] = useState<Mode>("record");
  const [target, setTarget] = useState("15");
  const [slides, setSlides] = useState<File | null>(null);
  const [transcript, setTranscript] = useState("");
  const [source, setSource] = useState<"live" | "typed">("typed");
  const [audio, setAudio] = useState<Blob | null>(null);
  const [audioName, setAudioName] = useState("recording.webm");
  const [duration, setDuration] = useState<number | null>(null);
  const [consent, setConsent] = useState(false);
  const [recording, setRecording] = useState(false);
  const [elapsed, setElapsed] = useState(0);
  const [micError, setMicError] = useState<string | null>(null);
  const recorder = useRef<MediaRecorder | null>(null);
  const startedAt = useRef(0);
  const dictation = useDictation((t) => setTranscript((x) => (x ? `${x} ${t}` : t)));
  const audioUrl = useMemo(() => (audio ? URL.createObjectURL(audio) : null), [audio]);
  useEffect(() => () => { if (audioUrl) URL.revokeObjectURL(audioUrl); }, [audioUrl]);

  useEffect(() => {
    if (!recording) return;
    const t = setInterval(() => setElapsed(Math.round((Date.now() - startedAt.current) / 1000)), 500);
    return () => clearInterval(t);
  }, [recording]);

  async function startRecording() {
    setMicError(null);
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      const rec = new MediaRecorder(stream);
      const parts: Blob[] = [];
      rec.ondataavailable = (e) => e.data.size && parts.push(e.data);
      rec.onstop = () => {
        stream.getTracks().forEach((t) => t.stop());
        setAudio(new Blob(parts, { type: rec.mimeType || "audio/webm" }));
        setAudioName(rec.mimeType.includes("ogg") ? "recording.ogg" : rec.mimeType.includes("mp4") ? "recording.m4a" : "recording.webm");
        setDuration(Math.round((Date.now() - startedAt.current) / 1000));
      };
      recorder.current = rec;
      startedAt.current = Date.now();
      setElapsed(0);
      setTranscript("");
      setSource("live");
      rec.start(1000);
      setRecording(true);
      if (dictation.supported) dictation.start();
    } catch {
      setMicError("Couldn't access the microphone. Check browser permissions, or upload or type instead.");
    }
  }

  function stopRecording() {
    recorder.current?.stop();
    dictation.stop();
    setRecording(false);
  }

  function pickAudioFile(f: File | null) {
    setAudio(f);
    setAudioName(f?.name ?? "recording");
    setDuration(null);
    if (!f) return;
    const el = new Audio(URL.createObjectURL(f));
    el.onloadedmetadata = () => Number.isFinite(el.duration) && setDuration(Math.round(el.duration));
  }

  function submit() {
    const fd = new FormData();
    fd.set("targetMinutes", target);
    if (slides) fd.set("slides", slides);
    if (transcript.trim()) {
      fd.set("transcript", transcript.trim());
      fd.set("transcriptSource", source);
    }
    if (duration) fd.set("durationSec", String(duration));
    // The recording is only sent with explicit consent; the transcript and timing are still used without it.
    if (audio && consent) {
      fd.set("audio", new File([audio], audioName, { type: audio.type }));
      fd.set("audioConsent", "on");
    }
    startTransition(() => formAction(fd));
  }

  const tabs: [Mode, string][] = [["record", "Record now"], ["upload", "Upload audio"], ["type", "Type or paste"]];
  const hasSomething = !!slides || !!transcript.trim();

  return (
    <div className="space-y-6">
      <section className="card grid gap-6 md:grid-cols-[1fr_220px]">
        <div>
          <h2 className="font-display text-xl font-semibold">1 · Slides <span className="text-sm font-normal text-muted">(optional)</span></h2>
          <label className="mt-4 flex cursor-pointer items-center gap-4 rounded-xl border-2 border-dashed border-border p-5 transition hover:border-accent/60 has-[:focus-visible]:outline-2 has-[:focus-visible]:outline-offset-2 has-[:focus-visible]:outline-accent">
            <span className="flex h-11 w-11 items-center justify-center rounded-xl bg-accent/15 text-accent-2"><Icon name="upload" /></span>
            <span>
              <span className="block font-medium">{slides?.name ?? "Choose your slide deck"}</span>
              <span className="text-sm text-muted">PPTX or PDF · up to 25 MB</span>
            </span>
            <input type="file" accept=".pptx,.pdf" className="sr-only" onChange={(e) => setSlides(e.target.files?.[0] ?? null)} />
          </label>
        </div>
        <div>
          <label htmlFor="target" className="label">Target length</label>
          <select id="target" value={target} onChange={(e) => setTarget(e.target.value)} className="input">
            {[5, 10, 15, 20, 30, 45].map((m) => <option key={m} value={m}>{m} minutes</option>)}
          </select>
        </div>
      </section>

      <section className="card">
        <h2 className="font-display text-xl font-semibold">2 · Your talk <span className="text-sm font-normal text-muted">(optional, recommended)</span></h2>
        <div role="tablist" className="mt-4 flex flex-wrap gap-1.5">
          {tabs.map(([m, l]) => (
            <button key={m} role="tab" type="button" aria-selected={mode === m} disabled={recording} onClick={() => setMode(m)}
              className={`rounded-lg border px-3 py-1.5 text-sm transition ${mode === m ? "border-accent bg-accent/15" : "border-border text-muted hover:border-accent/50"}`}>
              {l}
            </button>
          ))}
        </div>

        {mode === "record" && (
          <div className="mt-5 space-y-4">
            <div className="flex flex-wrap items-center gap-4 rounded-xl border border-border bg-background/50 p-4">
              <button type="button" onClick={recording ? stopRecording : startRecording}
                className={`flex h-14 w-14 items-center justify-center rounded-full transition ${recording ? "bg-danger text-white" : "bg-accent text-white hover:brightness-110"}`}
                aria-label={recording ? "Stop recording" : "Start recording"}>
                {recording ? <span className="h-4 w-4 rounded-sm bg-white" /> : <span className="h-4 w-4 rounded-full bg-white" />}
              </button>
              <div>
                <p className="font-mono text-2xl">{fmt(recording ? elapsed : duration ?? 0)} <span className="text-sm text-muted">/ {target}:00</span></p>
                <p className="text-xs text-muted">{recording ? "Recording… present as you would to the panel." : audio ? "Recording finished. Review the transcript below." : "Audio only. No video is captured."}</p>
              </div>
            </div>
            {!dictation.supported && <p className="text-xs text-amber-200">Live transcription isn’t available here. You can still record, then type or paste the transcript.</p>}
            {dictation.supported && <p className="text-xs text-muted">Live transcription uses your browser’s speech service (Chrome and Edge send audio to Google or Microsoft). Review and correct the transcript before submitting.</p>}
            {(micError || dictation.error) && <p role="alert" className="text-sm text-danger">{micError ?? dictation.error}</p>}
            {recording && dictation.interim && <p className="text-sm italic text-muted">{dictation.interim}</p>}
            {audioUrl && !recording && <audio controls src={audioUrl} className="w-full" />}
          </div>
        )}

        {mode === "upload" && (
          <div className="mt-5 space-y-3">
            <input type="file" accept="audio/*,.webm,.m4a,.mp3,.wav,.ogg" className="input" onChange={(e) => pickAudioFile(e.target.files?.[0] ?? null)} />
            <p className="text-xs text-muted">Uploaded recordings are stored for replay but not transcribed automatically. Paste your transcript below for the review.</p>
            {duration !== null && <p className="text-xs text-muted">Length: {fmt(duration)}</p>}
          </div>
        )}

        {mode === "type" && (
          <div className="mt-5">
            <label htmlFor="dur" className="label">How long did your talk take? (minutes, optional)</label>
            <input id="dur" type="number" min={1} max={240} className="input max-w-40" onChange={(e) => setDuration(e.target.value ? Math.round(Number(e.target.value) * 60) : null)} />
          </div>
        )}

        <div className="mt-5">
          <label htmlFor="transcript" className="label">Transcript {source === "live" && transcript ? "(from live transcription, edit freely)" : ""}</label>
          <textarea id="transcript" rows={8} value={transcript} disabled={recording}
            onChange={(e) => { setTranscript(e.target.value); if (mode !== "record") setSource("typed"); }}
            placeholder="What you said in your presentation. Speech-to-text mistakes won't count against you, but fixing them gives a better review."
            className="input resize-y leading-relaxed" />
        </div>

        {audio && (
          <label className="mt-4 flex items-start gap-2 text-sm">
            <input type="checkbox" checked={consent} onChange={(e) => setConsent(e.target.checked)} className="mt-1 h-4 w-4 accent-[var(--accent)]" />
            <span>Save my recording so I can replay it. It stays private to my account and I can delete it at any time. <span className="text-muted">If unchecked, only the transcript is saved.</span></span>
          </label>
        )}
      </section>

      {state?.error && <p role="alert" className="rounded-lg border border-danger/40 bg-danger/10 px-3 py-2 text-sm text-danger">{state.error}</p>}
      <button type="button" onClick={submit} disabled={pending || recording || !hasSomething} className="btn px-8 py-3 text-base">
        {pending ? "Uploading…" : "Review my presentation"}
      </button>
    </div>
  );
}
