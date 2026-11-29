import Link from "next/link";
import type { ReactNode } from "react";
import { PANELISTS } from "@/lib/panel";

const ICONS = {
  upload: "M12 16V4m0 0-4 4m4-4 4 4M4 16v2a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2v-2",
  doc: "M14 3H7a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h10a2 2 0 0 0 2-2V8l-5-5Zm0 0v5h5M9 13h6M9 17h4",
  check: "m5 12 5 5L20 7",
  lock: "M7 11V8a5 5 0 0 1 10 0v3M6 11h12v9H6z",
  spark: "M12 3v4m0 10v4M3 12h4m10 0h4M6 6l2.5 2.5M15.5 15.5 18 18M6 18l2.5-2.5M15.5 8.5 18 6",
  shield: "M12 3 5 6v6c0 4 3 7.5 7 9 4-1.5 7-5 7-9V6l-7-3Z",
  quote: "M8 7H5a1 1 0 0 0-1 1v4a1 1 0 0 0 1 1h3v3l3-3V8a1 1 0 0 0-1-1Zm11 0h-3a1 1 0 0 0-1 1v4a1 1 0 0 0 1 1h3v3l3-3V8a1 1 0 0 0-1-1Z",
  alert: "M12 9v4m0 4h.01M10.3 3.9 2.4 18a2 2 0 0 0 1.7 3h15.8a2 2 0 0 0 1.7-3L13.7 3.9a2 2 0 0 0-3.4 0Z",
  arrow: "M5 12h14m-6-6 6 6-6 6",
  plus: "M12 5v14M5 12h14",
  gauge: "M12 14l4-4M3.5 17a9 9 0 1 1 17 0",
  users: "M16 19v-1a4 4 0 0 0-4-4H6a4 4 0 0 0-4 4v1M9 10a3 3 0 1 0 0-6 3 3 0 0 0 0 6Zm13 9v-1a4 4 0 0 0-3-3.9M16 4.1a3 3 0 0 1 0 5.8",
  book: "M4 19.5A2.5 2.5 0 0 1 6.5 17H20V3H6.5A2.5 2.5 0 0 0 4 5.5v14ZM4 19.5A2.5 2.5 0 0 0 6.5 22H20v-5",
  edit: "M4 20h4L19 9l-4-4L4 16v4Zm9-13 4 4",
} as const;
export type IconName = keyof typeof ICONS;

export function Icon({ name, className = "h-5 w-5" }: { name: IconName; className?: string }) {
  return (
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={1.8} strokeLinecap="round" strokeLinejoin="round" className={className} aria-hidden>
      <path d={ICONS[name]} />
    </svg>
  );
}

const TONES = {
  neutral: "border-border text-muted",
  accent: "border-accent/40 bg-accent/10 text-accent",
  good: "border-emerald-400/40 bg-emerald-400/10 text-emerald-300",
  warn: "border-amber-400/40 bg-amber-400/10 text-amber-300",
  bad: "border-danger/40 bg-danger/10 text-danger",
} as const;

export function Badge({ tone = "neutral", children }: { tone?: keyof typeof TONES; children: ReactNode }) {
  return <span className={`inline-flex items-center gap-1 rounded-full border px-2.5 py-0.5 text-xs font-medium ${TONES[tone]}`}>{children}</span>;
}

export function PanelistAvatar({ id, size = "md", ring = false }: { id: (typeof PANELISTS)[number]["id"]; size?: "sm" | "md" | "lg"; ring?: boolean }) {
  const p = PANELISTS.find((x) => x.id === id)!;
  const dim = { sm: "h-8 w-8 text-[10px]", md: "h-11 w-11 text-xs", lg: "h-14 w-14 text-sm" }[size];
  return (
    <span
      title={p.name}
      className={`inline-flex shrink-0 items-center justify-center rounded-full font-semibold text-white ${dim} ${ring ? "ring-2 ring-offset-2 ring-offset-background" : ""}`}
      style={{ background: `linear-gradient(135deg, ${p.color}, ${p.color}99)`, ["--tw-ring-color" as string]: p.color }}
    >
      {p.initials}
    </span>
  );
}

export type StepState = "done" | "current" | "locked" | "todo";
export type Step = { label: string; hint: string; state: StepState; href?: string };

export function Stepper({ steps }: { steps: Step[] }) {
  return (
    <ol className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-6">
      {steps.map((s, i) => {
        const Box = s.href ? Link : "div";
        return (
        <li key={s.label} aria-current={s.state === "current" ? "step" : undefined}>
          <Box
          href={s.href as string}
          className={`relative block h-full rounded-lg border p-3 ${s.href ? "transition hover:border-accent/60 hover:bg-accent/5" : ""} ${
            s.state === "current" ? "border-accent bg-accent/10 shadow-[0_0_24px_-8px_var(--accent)]" : s.state === "done" ? "border-emerald-400/30 bg-emerald-400/5" : "border-border"
          } ${s.state === "locked" ? "opacity-55" : ""}`}
        >
          <div className="flex items-center gap-2">
            <span
              className={`flex h-6 w-6 items-center justify-center rounded-full text-xs font-semibold ${
                s.state === "done" ? "bg-emerald-400 text-background" : s.state === "current" ? "bg-[#2563eb] text-white" : "bg-border text-muted"
              }`}
            >
              {s.state === "done" ? <Icon name="check" className="h-3.5 w-3.5" /> : s.state === "locked" ? <Icon name="lock" className="h-3 w-3" /> : i + 1}
            </span>
            <span className="text-sm font-medium">{s.label}</span>
          </div>
          <p className="mt-1.5 text-xs text-muted">{s.hint}</p>
          </Box>
        </li>
        );
      })}
    </ol>
  );
}

export function PageHeader({ eyebrow, title, children }: { eyebrow?: string; title: ReactNode; children?: ReactNode }) {
  return (
    <div className="fade-up mb-8 flex flex-wrap items-end justify-between gap-4">
      <div>
        {eyebrow && <p className="text-xs font-medium uppercase tracking-[0.2em] text-accent">{eyebrow}</p>}
        <h1 className="font-display mt-2 text-3xl font-semibold tracking-tight sm:text-4xl">{title}</h1>
      </div>
      {children}
    </div>
  );
}
