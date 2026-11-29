"use client";
// Browser-native speech. Recognition (Chrome/Edge) streams audio to the browser vendor's speech service;
// synthesis runs locally. Both are optional: every flow also works by typing.
import { useCallback, useEffect, useRef, useState } from "react";
import { Icon } from "./ui";

type Recognition = {
  continuous: boolean;
  interimResults: boolean;
  lang: string;
  start(): void;
  stop(): void;
  onresult: ((e: { resultIndex: number; results: ArrayLike<{ isFinal: boolean; 0: { transcript: string } }> }) => void) | null;
  onerror: ((e: { error: string }) => void) | null;
  onend: (() => void) | null;
};

function makeRecognition(): Recognition | null {
  if (typeof window === "undefined") return null;
  const w = window as unknown as { SpeechRecognition?: new () => Recognition; webkitSpeechRecognition?: new () => Recognition };
  // Electron exposes the API but has no speech service behind it, so treat the desktop app as unsupported.
  const Ctor = navigator.userAgent.includes("Electron") ? undefined : (w.SpeechRecognition ?? w.webkitSpeechRecognition);
  return Ctor ? new Ctor() : null;
}

/** Continuous dictation. `onFinal` receives each finalized phrase; `interim` is the in-progress text. */
export function useDictation(onFinal: (text: string) => void) {
  const [supported, setSupported] = useState(false);
  const [listening, setListening] = useState(false);
  const [interim, setInterim] = useState("");
  const [error, setError] = useState<string | null>(null);
  const rec = useRef<Recognition | null>(null);
  const wanted = useRef(false);
  const cb = useRef(onFinal);
  cb.current = onFinal;

  useEffect(() => setSupported(!!makeRecognition()), []);

  const start = useCallback(() => {
    const r = makeRecognition();
    if (!r) return;
    r.continuous = true;
    r.interimResults = true;
    r.lang = navigator.language || "en-US";
    r.onresult = (e) => {
      let live = "";
      for (let i = e.resultIndex; i < e.results.length; i++) {
        const res = e.results[i];
        if (res.isFinal) cb.current(res[0].transcript.trim());
        else live += res[0].transcript;
      }
      setInterim(live);
    };
    r.onerror = (e) => {
      if (e.error === "not-allowed" || e.error === "service-not-allowed") {
        wanted.current = false;
        setError("Microphone or speech recognition was blocked. You can type instead.");
      } else if (e.error !== "no-speech" && e.error !== "aborted") setError(`Speech recognition error: ${e.error}`);
    };
    // Browsers end recognition after silence; restart while the user still wants to dictate.
    r.onend = () => (wanted.current ? r.start() : (setListening(false), setInterim("")));
    wanted.current = true;
    setError(null);
    rec.current = r;
    r.start();
    setListening(true);
  }, []);

  const stop = useCallback(() => {
    wanted.current = false;
    rec.current?.stop();
  }, []);

  useEffect(() => () => { wanted.current = false; rec.current?.stop(); }, []);
  return { supported, listening, interim, error, start, stop };
}

/** Dictate button that appends recognized speech to a text value. */
export function DictateButton({ onText, disabled }: { onText: (t: string) => void; disabled?: boolean }) {
  const d = useDictation(onText);
  if (!d.supported) return null;
  return (
    <span className="inline-flex flex-wrap items-center gap-2">
      <button type="button" disabled={disabled} onClick={d.listening ? d.stop : d.start} aria-pressed={d.listening}
        className={`btn-ghost px-3 py-1.5 text-sm ${d.listening ? "border-danger/60 text-danger" : ""}`}>
        <span className={`h-2 w-2 rounded-full ${d.listening ? "animate-pulse bg-danger" : "bg-muted"}`} aria-hidden />
        {d.listening ? "Stop dictating" : "Speak answer"}
      </button>
      {d.listening && d.interim && <span className="text-xs italic text-muted">{d.interim}</span>}
      {d.error && <span role="alert" className="text-xs text-danger">{d.error}</span>}
    </span>
  );
}

/** Reads text aloud with the device's local voice; pitch varies per panelist so voices feel distinct. */
export function ReadAloud({ text, pitch = 1, autoPlay = false }: { text: string; pitch?: number; autoPlay?: boolean }) {
  const [supported, setSupported] = useState(false);
  const [speaking, setSpeaking] = useState(false);
  const speak = useCallback(() => {
    const u = new SpeechSynthesisUtterance(text);
    u.pitch = pitch;
    u.rate = 0.98;
    u.onend = u.onerror = () => setSpeaking(false);
    speechSynthesis.cancel();
    speechSynthesis.speak(u);
    setSpeaking(true);
  }, [text, pitch]);
  useEffect(() => {
    const ok = typeof window !== "undefined" && "speechSynthesis" in window;
    setSupported(ok);
    if (ok && autoPlay) speak();
    return () => { if (ok) speechSynthesis.cancel(); };
  }, [autoPlay, speak]);
  if (!supported) return null;
  return (
    <button type="button" onClick={speaking ? () => { speechSynthesis.cancel(); setSpeaking(false); } : speak} className="btn-ghost px-3 py-1.5 text-sm" aria-pressed={speaking}>
      <Icon name="quote" className="h-4 w-4" /> {speaking ? "Stop" : "Read aloud"}
    </button>
  );
}
