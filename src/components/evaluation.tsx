import { readable } from "@/lib/format";
import { DIMENSIONS, type Dimension, type Evaluation } from "@/lib/defense/rubric";

const LABEL: Record<Dimension, string> = {
  accuracy: "Accuracy", understanding: "Understanding", justification: "Justification", evidence: "Evidence",
  relevance: "Relevance", clarity: "Clarity", criticalThinking: "Critical thinking",
};

export function EvaluationCard({ e: raw, chunks }: { e: Evaluation; chunks?: Map<number, { page: number | null; heading: string | null }> }) {
  const r = (t: string) => readable(t, chunks);
  const e = { ...raw, strengths: r(raw.strengths), gaps: r(raw.gaps), inconsistencies: raw.inconsistencies && r(raw.inconsistencies), rationale: r(raw.rationale), betterStructure: r(raw.betterStructure), practiceQuestion: r(raw.practiceQuestion) };
  return (
    <div className="grid gap-5 md:grid-cols-[minmax(0,260px)_1fr]">
      <div className="space-y-2">
        {(Object.keys(DIMENSIONS) as Dimension[]).map((k) => (
          <div key={k} className="flex items-center gap-2 text-sm" title={DIMENSIONS[k]}>
            <span className="w-28 shrink-0 text-muted">{LABEL[k]}</span>
            <span className="h-1.5 flex-1 overflow-hidden rounded-full bg-border">
              <span className={`block h-full rounded-full ${e.scores[k] >= 4 ? "bg-emerald-400" : e.scores[k] >= 3 ? "bg-accent" : "bg-amber-400"}`} style={{ width: `${e.scores[k] * 20}%` }} />
            </span>
            <span className="w-7 text-right font-mono text-xs">{e.scores[k]}/5</span>
          </div>
        ))}
      </div>
      <dl className="space-y-3 text-sm leading-relaxed">
        <div><dt className="font-medium text-emerald-300">What worked</dt><dd className="text-muted">{e.strengths}</dd></div>
        <div><dt className="font-medium text-amber-300">What was missing</dt><dd className="text-muted">{e.gaps}</dd></div>
        {e.inconsistencies && !/^none\.?$/i.test(e.inconsistencies.trim()) && (
          <div><dt className="font-medium text-danger">Conflicts with your manuscript</dt><dd className="text-muted">{e.inconsistencies}</dd></div>
        )}
        <div><dt className="font-medium">Why this score</dt><dd className="text-muted">{e.rationale}</dd></div>
        <div className="rounded-lg border border-accent/30 bg-accent/5 p-3">
          <dt className="font-medium text-accent-2">How to build a stronger answer</dt>
          <dd className="text-muted">{e.betterStructure}</dd>
          <p className="mt-2 text-xs text-muted/80">AI-generated guidance. Use it as a structure, not a script to memorize.</p>
        </div>
        <div><dt className="font-medium">Practice next</dt><dd className="italic text-muted">“{e.practiceQuestion}”</dd></div>
      </dl>
    </div>
  );
}
