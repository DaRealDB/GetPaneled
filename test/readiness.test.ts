import { describe, expect, it } from "vitest";
import type { Evaluation } from "@/lib/defense/rubric";
import { buildPlan } from "@/lib/readiness/plan";
import { bandFor, confidenceGap, scoreSession } from "@/lib/readiness/score";

const ev = (n: number, over: Partial<Evaluation["scores"]> = {}, extra: Partial<Evaluation> = {}): Evaluation => ({
  scores: { accuracy: n, understanding: n, justification: n, evidence: n, relevance: n, clarity: n, criticalThinking: n, ...over },
  strengths: "s", gaps: `gap-${n}`, inconsistencies: "None", rationale: "r", betterStructure: "b", practiceQuestion: `practice-${n}`, ...extra,
});

describe("scoreSession", () => {
  it("maps rubric 1–5 to 0–100 and leaves presentation unassessed instead of zero", () => {
    const r = scoreSession([
      { ord: 1, category: "foundational", evaluation: ev(5) },
      { ord: 2, category: "methodological", evaluation: ev(5) },
      { ord: 3, category: "analytical", evaluation: ev(5) },
    ]);
    expect(r.overall).toBe(100); // perfect answers aren't dragged down by the missing presentation
    expect(r.dimensions.find((d) => d.key === "presentation")?.score).toBeNull();
    expect(r.assessedWeight).toBe(90);
    expect(r.band).toBe("Highly Prepared");
  });

  it("renormalizes over assessed dimensions only", () => {
    // Only a methodological question: methodology, critical, evidence and clarity are assessed (20+15+15+5 = 55).
    const r = scoreSession([{ ord: 1, category: "methodological", evaluation: ev(3) }]);
    expect(r.assessedWeight).toBe(55);
    expect(r.overall).toBe(50);
    expect(r.dimensions.find((d) => d.key === "findings")?.score).toBeNull();
  });

  it("weights dimensions as specified", () => {
    // Methodology strong (5), everything else weak (1): methodology is 20/55 of the assessed weight.
    const r = scoreSession([{ ord: 1, category: "methodological", evaluation: ev(1, { justification: 5, evidence: 5, understanding: 5 }) }]);
    const m = r.dimensions.find((d) => d.key === "methodology")!.score;
    expect(m).toBe(100);
    // evidence dim = (accuracy 1 + evidence 5)/2 = 3 → 50; critical 0; clarity 0
    expect(r.overall).toBe(Math.round((100 * 20 + 0 * 15 + 50 * 15 + 0 * 5) / 55));
  });

  it("flags low evidence and returns null with no answers", () => {
    expect(scoreSession([{ ord: 1, category: "critical", evaluation: ev(4) }]).lowEvidence).toBe(true);
    expect(scoreSession([])).toMatchObject({ overall: null, band: null });
  });
});

describe("bands and confidence", () => {
  it("uses the spec's band boundaries", () => {
    expect([95, 90, 89, 80, 79, 70, 69, 60, 59, 0].map((s) => bandFor(s).label)).toEqual([
      "Highly Prepared", "Highly Prepared", "Defense Ready", "Defense Ready", "Nearly Ready",
      "Nearly Ready", "Needs More Preparation", "Needs More Preparation", "Early Preparation", "Early Preparation",
    ]);
  });
  it("labels over- and under-confidence only beyond a 20-point gap", () => {
    expect(confidenceGap(5, 50)).toEqual({ felt: 100, diff: 50, kind: "over" });
    expect(confidenceGap(1, 60)?.kind).toBe("under");
    expect(confidenceGap(3, 60)?.kind).toBe("aligned");
    expect(confidenceGap(null, 60)).toBeNull();
  });
});

describe("buildPlan", () => {
  const turns = [
    { ord: 1, category: "foundational", question: "Q1", sources: [1], evaluation: ev(5), avg: 5 },
    { ord: 2, category: "methodological", question: "Q2", sources: [2, 3], evaluation: ev(2, {}, { inconsistencies: "Said n=200; C2 says 120." }), avg: 2 },
  ];
  const chunks = new Map([
    [1, { ord: 1, page: 1, heading: "Intro" }],
    [2, { ord: 2, page: 4, heading: "3.2 Sampling" }],
    [3, { ord: 3, page: 4, heading: "3.2 Sampling" }],
  ]);
  const plan = buildPlan({
    result: scoreSession(turns),
    turns,
    unanswered: 1,
    askedCategories: new Set(["foundational", "methodological"]),
    likelyQuestions: [{ question: "Why this framework?", category: "conceptual" }, { question: "Why n=120?", category: "methodological" }],
    chunks,
  });

  it("ties every priority to observed answers and manuscript sections", () => {
    expect(plan.plan[0]).toMatchObject({ key: "methodology", reason: "gap-2", practice: ["practice-2"] });
    expect(plan.plan[0].sections).toEqual([{ ord: 2, page: 4, heading: "3.2 Sampling" }]); // de-duplicated
    expect(plan.plan.some((p) => p.key === "understanding")).toBe(false); // scored 100, not a weakness
  });
  it("does not repeat the same reason or practice question across priorities", () => {
    const reasons = plan.plan.map((p) => p.reason).filter(Boolean);
    const practice = plan.plan.flatMap((p) => p.practice);
    expect(new Set(reasons).size).toBe(reasons.length);
    expect(new Set(practice).size).toBe(practice.length);
  });
  it("collects struggles, conflicts and unpracticed categories", () => {
    expect(plan.struggled).toEqual([{ ord: 2, question: "Q2", avg: 2 }]);
    expect(plan.unsupported).toHaveLength(1);
    expect(plan.unpracticed).toEqual([{ question: "Why this framework?", category: "conceptual" }]);
    expect(plan.strongest).toContain("understanding");
    expect(plan.unanswered).toBe(1);
  });
});
