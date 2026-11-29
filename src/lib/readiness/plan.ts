// Turns a scored session into report findings and a practice plan. Pure; every item traces to a turn or the profile.
import type { Evaluation } from "@/lib/defense/rubric";
import { READINESS_DIMENSIONS, type ReadinessKey, type ReadinessResult } from "./score";

export type PlanTurn = { ord: number; category: string; question: string; sources: number[]; evaluation: Evaluation; avg: number };
export type Section = { page: number | null; heading: string | null; ord: number };

export type ReportDetails = {
  struggled: { ord: number; question: string; avg: number }[];
  unsupported: { ord: number; question: string; note: string }[];
  sectionsToReview: Section[];
  unpracticed: { question: string; category: string }[];
  plan: { key: ReadinessKey; label: string; score: number; reason: string; practice: string[]; sections: Section[] }[];
  strongest: ReadinessKey[];
  unanswered: number;
};

const STRUGGLE_BELOW = 3; // rubric average, 1-5
const PLAN_BELOW = 80; // readiness dimension score, 0-100

export function buildPlan(input: {
  result: ReadinessResult;
  turns: PlanTurn[];
  unanswered: number;
  askedCategories: Set<string>;
  likelyQuestions: { question: string; category: string }[];
  chunks: Map<number, { ord: number; page: number | null; heading: string | null }>;
}): ReportDetails {
  const { result, turns, chunks } = input;
  const sectionsOf = (ts: PlanTurn[]) => {
    const seen = new Map<string, Section>();
    for (const t of ts)
      for (const o of t.sources) {
        const c = chunks.get(o);
        const key = `${c?.heading ?? ""}|${c?.page ?? ""}`;
        if (c && (!seen.has(key) || seen.get(key)!.ord > c.ord)) seen.set(key, { page: c.page, heading: c.heading, ord: c.ord });
      }
    return [...seen.values()].sort((a, b) => a.ord - b.ord);
  };

  const struggledTurns = turns.filter((t) => t.avg < STRUGGLE_BELOW).sort((a, b) => a.avg - b.avg);
  const assessed = result.dimensions.filter((d) => d.score !== null).sort((a, b) => a.score! - b.score!);

  // One answer can feed several dimensions; prefer text not already used by a higher priority.
  const usedReasons = new Set<string>();
  const usedPractice = new Set<string>();
  const plan = assessed
    .filter((d) => d.score! < PLAN_BELOW)
    .slice(0, 3)
    .map((d) => {
      const def = READINESS_DIMENSIONS[d.key];
      const inDim = turns
        .filter((t) => def.categories === "all" || (def.categories as string[]).includes(t.category))
        .map((t) => ({ t, v: def.rubric.reduce((a, r) => a + t.evaluation.scores[r], 0) / def.rubric.length }))
        .sort((a, b) => a.v - b.v);
      const reason = inDim.map(({ t }) => t.evaluation.gaps).find((g) => g && !usedReasons.has(g)) ?? "";
      const practice = [...new Set(inDim.map(({ t }) => t.evaluation.practiceQuestion))].filter((q) => q && !usedPractice.has(q)).slice(0, 2);
      if (reason) usedReasons.add(reason);
      practice.forEach((q) => usedPractice.add(q));
      return { key: d.key, label: d.label, score: d.score!, reason, practice, sections: sectionsOf(inDim.slice(0, 2).map(({ t }) => t)) };
    });

  return {
    struggled: struggledTurns.map((t) => ({ ord: t.ord, question: t.question, avg: Math.round(t.avg * 10) / 10 })),
    unsupported: turns
      .filter((t) => t.evaluation.inconsistencies && !/^none\.?$/i.test(t.evaluation.inconsistencies.trim()))
      .map((t) => ({ ord: t.ord, question: t.question, note: t.evaluation.inconsistencies })),
    sectionsToReview: sectionsOf(struggledTurns),
    unpracticed: input.likelyQuestions.filter((q) => !input.askedCategories.has(q.category)).slice(0, 4),
    plan,
    strongest: assessed.filter((d) => d.score! >= 70).slice(-2).reverse().map((d) => d.key),
    unanswered: input.unanswered,
  };
}
