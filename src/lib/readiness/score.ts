// Readiness scoring (spec §4). Pure and deterministic: the same session always yields the same report.
import type { Dimension, Evaluation } from "@/lib/defense/rubric";

/** Bump when weights, mappings or bands change. Stored on each report. */
export const SCORING_VERSION = "2026-11-v1";

type ReadinessDef = { label: string; weight: number; rubric: Dimension[]; categories: string[] | "all"; why: string };

// shortcut: one weight set for every defense type; make per-institution/defense-type when educators ask.
export const READINESS_DIMENSIONS = {
  understanding: { label: "Research understanding", weight: 20, rubric: ["understanding", "accuracy"],
    categories: ["foundational", "conceptual", "practical", "ethical", "reflection", "unexpected"], why: "Understanding and accuracy on foundational and conceptual questions" },
  methodology: { label: "Methodology defense", weight: 20, rubric: ["justification", "evidence", "understanding"],
    categories: ["methodological", "comparative"], why: "Justification, evidence and understanding on methodology questions" },
  findings: { label: "Findings and interpretation", weight: 15, rubric: ["accuracy", "understanding", "evidence"],
    categories: ["analytical"], why: "Accuracy, understanding and evidence on results questions" },
  critical: { label: "Critical thinking and limitations", weight: 15, rubric: ["criticalThinking"],
    categories: "all", why: "Critical thinking across every answer, with critical questions counted twice" },
  evidence: { label: "Answer accuracy and evidence", weight: 15, rubric: ["accuracy", "evidence"], categories: "all", why: "Accuracy and evidence across every answer" },
  presentation: { label: "Presentation communication", weight: 10, rubric: [], categories: [], why: "Your latest Presentation Studio review (coverage, clarity, and flow of slides and talk)" },
  clarity: { label: "Response organization and clarity", weight: 5, rubric: ["clarity", "relevance"], categories: "all", why: "Clarity and relevance across every answer" },
} satisfies Record<string, ReadinessDef>;
export type ReadinessKey = keyof typeof READINESS_DIMENSIONS;

export const BANDS = [
  { min: 90, label: "Highly Prepared", note: "Strong performance across assessed areas; continue targeted practice." },
  { min: 80, label: "Defense Ready", note: "Good preparation with a few areas to reinforce." },
  { min: 70, label: "Nearly Ready", note: "Several weaknesses should be addressed." },
  { min: 60, label: "Needs More Preparation", note: "Important gaps remain." },
  { min: 0, label: "Early Preparation", note: "Focus on research understanding and foundational questions." },
] as const;
export const bandFor = (score: number) => BANDS.find((b) => score >= b.min)!;

export const MIN_ANSWERS_FOR_CONFIDENT_SCORE = 4;

export type ScoredTurn = { ord: number; category: string; evaluation: Evaluation };
export type DimensionResult = { key: ReadinessKey; label: string; weight: number; score: number | null; answers: number; why: string };
export type ReadinessResult = {
  overall: number | null;
  band: string | null;
  dimensions: DimensionResult[];
  assessedWeight: number; // sum of weights actually assessed (before renormalizing)
  answersEvaluated: number;
  lowEvidence: boolean;
};

/** 1-5 rubric average → 0-100. */
const toPercent = (avg: number) => Math.round(((avg - 1) / 4) * 100);

/** `presentation` is the 0–100 Presentation Studio score, or null when no presentation was reviewed. */
export function scoreSession(turns: ScoredTurn[], presentation: number | null = null): ReadinessResult {
  const dimensions: DimensionResult[] = (Object.entries(READINESS_DIMENSIONS) as [ReadinessKey, ReadinessDef][]).map(([key, d]) => {
    if (key === "presentation") return { key, label: d.label, weight: d.weight, score: turns.length ? presentation : null, answers: 0, why: d.why };
    const relevant = turns.filter((t) => d.categories === "all" || d.categories.includes(t.category));
    const values: number[] = [];
    for (const t of relevant) {
      const v = d.rubric.reduce((a, r) => a + t.evaluation.scores[r], 0) / (d.rubric.length || 1);
      // Critical questions are the clearest test of critical thinking, so they count twice there.
      values.push(v);
      if (key === "critical" && t.category === "critical") values.push(v);
    }
    const score = d.rubric.length && values.length ? toPercent(values.reduce((a, b) => a + b, 0) / values.length) : null;
    return { key, label: d.label, weight: d.weight, score, answers: relevant.length, why: d.why };
  });

  const assessed = dimensions.filter((d) => d.score !== null);
  const assessedWeight = assessed.reduce((a, d) => a + d.weight, 0);
  // Unassessed dimensions are excluded and the rest renormalized; never silently counted as zero (spec §4.1).
  const overall = assessedWeight ? Math.round(assessed.reduce((a, d) => a + d.score! * d.weight, 0) / assessedWeight) : null;
  return {
    overall,
    band: overall === null ? null : bandFor(overall).label,
    dimensions,
    assessedWeight,
    answersEvaluated: turns.length,
    lowEvidence: turns.length < MIN_ANSWERS_FOR_CONFIDENT_SCORE,
  };
}

/** Self-reported confidence (1-5) on the same 0-100 scale, and how it compares with assessed readiness. */
export function confidenceGap(confidence: number | null, overall: number | null) {
  if (confidence === null || overall === null) return null;
  const felt = toPercent(confidence);
  const diff = felt - overall;
  const kind = diff > 20 ? "over" : diff < -20 ? "under" : "aligned";
  return { felt, diff, kind } as const;
}
