// Standard Mode: question bank integrity, deterministic selection, follow-up rules, scoring, and the no-AI guarantee.
import { describe, expect, it } from "vitest";
import { PANELISTS } from "@/lib/panel";
import { BANK, BANK_VERSION, QUESTION_BY_ID } from "@/lib/standard/bank";
import { applicableTopics, elementsFor, isComplete, nextStep, planTopics, probeBudget, type StdConfig, type StdTurn } from "@/lib/standard/engine";
import { RECOVERED_CREDIT, scoreStandard, type StdTurnRow } from "@/lib/standard/score";
import { RESEARCH_TYPES, TOPIC_ORDER, type ResearchType } from "@/lib/standard/types";

const cfg = (o: Partial<StdConfig> = {}): StdConfig => ({
  researchType: "quantitative", difficulty: 3, strictness: 2, panel: ["chair", "method", "critic"], count: 5, focus: [], seed: "s1", ...o,
});

/** Plays a whole session: answers every question, covering the elements `cover` returns. */
function play(c: StdConfig, cover: (qid: string) => number[] = () => [0, 1, 2, 3]) {
  const turns: (StdTurn & { text: string; panelistId: string; reason: string })[] = [];
  for (let guard = 0; guard < 100; guard++) {
    const n = nextStep(c, turns);
    if (!n) break;
    if (n.kind === "main") turns.push({ kind: "main", questionId: n.question.id, category: n.question.topic, outcome: "answered", selfCheck: { covered: cover(n.question.id) }, text: n.question.text, panelistId: n.panelistId, reason: n.reason });
    else turns.push({ kind: "followup", questionId: n.questionId, category: n.topic, outcome: "answered", selfCheck: { covered: [] }, text: n.text, panelistId: n.panelistId, reason: n.reason });
  }
  return turns;
}

describe("question bank", () => {
  it("is well-formed: unique ids, valid roles, enough elements, probes on key elements", () => {
    expect(BANK_VERSION).toMatch(/^\d{4}-\d{2}-v\d+$/);
    expect(new Set(BANK.map((q) => q.id)).size).toBe(BANK.length);
    const roles = new Set(PANELISTS.map((p) => p.id));
    for (const q of BANK) {
      expect(q.roles.length, q.id).toBeGreaterThan(0);
      q.roles.forEach((r) => expect(roles.has(r), `${q.id} role ${r}`).toBe(true));
      expect(q.elements.length, q.id).toBeGreaterThanOrEqual(3);
      expect(q.elements.some((e) => e.probe), `${q.id} has no follow-up probe`).toBe(true);
      expect(q.hint.length, q.id).toBeGreaterThan(10);
    }
  });

  it("covers every topic for every research type, and every difficulty level exists", () => {
    for (const t of Object.keys(RESEARCH_TYPES) as ResearchType[]) expect(applicableTopics(t), t).toEqual(TOPIC_ORDER);
    for (const d of [1, 2, 3, 4, 5]) expect(BANK.some((q) => q.difficulty === d), `difficulty ${d}`).toBe(true);
  });
});

describe("selection engine", () => {
  it("is deterministic for the same seed and varies with the seed", () => {
    const a = play(cfg()).map((t) => t.questionId);
    expect(play(cfg()).map((t) => t.questionId)).toEqual(a);
    const others = ["s2", "s3", "s4", "s5"].map((seed) => play(cfg({ seed })).map((t) => t.questionId).join());
    expect(others.some((o) => o !== a.join())).toBe(true);
  });

  it("never repeats a question, asks exactly `count` main questions, uses only the chosen panel, and explains each pick", () => {
    const c = cfg({ count: 12, panel: ["method", "expert"] });
    const turns = play(c);
    const mains = turns.filter((t) => t.kind === "main");
    expect(mains).toHaveLength(12);
    expect(new Set(mains.map((t) => t.questionId)).size).toBe(12);
    turns.forEach((t) => expect(["method", "expert"]).toContain(t.panelistId));
    mains.forEach((t) => expect(t.reason).toMatch(/Difficulty \d/));
    expect(isComplete(c, turns)).toBe(true);
  });

  it("keeps difficulty near the chosen level and fits the research type", () => {
    const c = cfg({ researchType: "qualitative", difficulty: 1, count: 8 });
    for (const t of play(c).filter((x) => x.kind === "main")) {
      const q = QUESTION_BY_ID.get(t.questionId!)!;
      expect(q.types.includes("any") || q.types.includes("qualitative"), q.id).toBe(true);
      expect(q.difficulty, q.id).toBeLessThanOrEqual(3); // ±1 preferred, wider only when a topic runs out
    }
  });

  it("puts weak topics first in a weakness drill", () => {
    expect(planTopics(cfg({ focus: ["sampling", "analysis"], count: 3 }))).toEqual(["sampling", "analysis", "sampling"]);
    expect(planTopics(cfg({ count: 3 }))[0]).toBe("problem");
  });

  it("asks follow-ups only for unchecked elements, within the strictness budget", () => {
    const none = () => [] as number[];
    expect(play(cfg({ strictness: 1 }), none).some((t) => t.kind === "followup")).toBe(false);
    for (const s of [2, 4, 5]) {
      const turns = play(cfg({ strictness: s, count: 3 }), none);
      let run = 0;
      for (const t of turns) {
        run = t.kind === "followup" ? run + 1 : 0;
        expect(run).toBeLessThanOrEqual(probeBudget(s));
      }
      expect(turns.some((t) => t.kind === "followup")).toBe(true);
      for (const f of turns.filter((t) => t.kind === "followup")) {
        const [qid, idx] = f.questionId!.split("#");
        expect(QUESTION_BY_ID.get(qid)!.elements[Number(idx)].probe).toBe(f.text);
      }
    }
    expect(play(cfg({ strictness: 5 }), () => [0, 1, 2, 3, 4]).some((t) => t.kind === "followup")).toBe(false); // all covered
  });

  it("refuses to move on while the current question is pending", () => {
    expect(() => nextStep(cfg(), [{ kind: "main", questionId: "prob-01", category: "problem", outcome: null, selfCheck: null }])).toThrow();
  });

  it("Formal and stricter panels also expect an organized answer", () => {
    const q = QUESTION_BY_ID.get("prob-01")!;
    expect(elementsFor(q, 2)).toHaveLength(q.elements.length);
    expect(elementsFor(q, 3)).toHaveLength(q.elements.length + 1);
  });
});

describe("standard scoring", () => {
  const row = (o: Partial<StdTurnRow>): StdTurnRow => ({ ord: 1, kind: "main", questionId: "prob-01", question: "", category: "problem", outcome: "answered", selfCheck: { covered: [] }, review: null, assists: [], answeredAt: new Date(), ...o });

  it("scores self-assessment, gives partial credit for recovery, excludes skips, and zeroes 'I don't know'", () => {
    const r = scoreStandard([
      row({ ord: 1, questionId: "prob-01", selfCheck: { covered: [0, 2] } }),
      row({ ord: 2, kind: "followup", questionId: "prob-01#1", selfCheck: { covered: [0] } }),
      row({ ord: 3, questionId: "gap-01", outcome: "skipped", selfCheck: null }),
      row({ ord: 4, questionId: "lit-01", outcome: "dont_know", selfCheck: null }),
    ], { planned: 3, strictness: 2, bankVersion: BANK_VERSION });
    expect(r.questions[0].self).toBe(Math.round(((2 + RECOVERED_CREDIT) / 3) * 100));
    expect(r.questions[1]).toMatchObject({ outcome: "skipped", self: null });
    expect(r.questions[2]).toMatchObject({ outcome: "dont_know", self: 0 });
    expect(r.completion).toMatchObject({ planned: 3, asked: 3, answered: 1, skipped: 1, dontKnow: 1, followups: 1 });
    expect(r.self.overall).toBe(Math.round((r.questions[0].self! + 0) / 2));
    expect(r.reviewer).toBeNull(); // no reviewer → not assessed, never borrowed from self
  });

  it("keeps reviewer scores separate and reports untouched dimensions as Not assessed (null)", () => {
    const r = scoreStandard([row({ selfCheck: { covered: [0, 1, 2] }, review: { reviewer: "Ms. Cruz", covered: [0], comment: "Be specific" } })], { planned: 1, strictness: 2, bankVersion: BANK_VERSION });
    expect(r.questions[0]).toMatchObject({ self: 100, reviewer: 33, reviewerComment: "Be specific" });
    expect(r.reviewer).toMatchObject({ name: "Ms. Cruz", overall: 33, reviewed: 1 });
    expect(r.self.dims.find((d) => d.dim === "justification")!.score).toBeNull(); // prob-01 has no justification element
  });
});

describe("no AI in Standard Mode", () => {
  it("the AI gate refuses anything but AI-Enhanced Mode", async () => {
    const { getAI, StandardModeError } = await import("@/lib/ai/provider");
    for (const mode of ["standard", null, undefined, ""]) expect(() => getAI({ mode, task: "defense_turn" })).toThrow(StandardModeError);
    expect(() => getAI({ mode: "ai", task: "defense_turn" })).not.toThrow();
  });
});

describe("draft profile (no AI)", () => {
  it("fills fields from matching section headings with cited excerpts, and marks the rest Not found", async () => {
    const { draftProfile, suggestResearchType } = await import("@/lib/standard/draft-profile");
    const p = draftProfile([
      { ord: 1, page: 1, heading: "Background of the Study", text: "Many Grade 7 learners read below grade level." },
      { ord: 2, page: 3, heading: "Statement of the Problem", text: "1. What is the reading level of learners?" },
      { ord: 3, page: 9, heading: "3.2 Sampling Technique", text: "Purposive sampling of 120 students. A t-test and weighted mean and Likert scale were used." },
    ], "Peer Tutoring");
    expect(p.source).toBe("headings");
    expect(p.fields.problemAndGap).toMatchObject({ basis: "stated", sources: ["C1"] });
    expect(p.fields.objectives.sources).toEqual(["C2"]);
    expect(p.fields.participants.sources).toEqual(["C3"]);
    expect(p.fields.findings.basis).toBe("not_found");
    expect(suggestResearchType("We used a t-test, ANOVA, and Pearson correlation on Likert data.")).toBe("quantitative");
    expect(suggestResearchType("Semi-structured interviews; thematic analysis following Braun and Clarke; themes emerged on lived experience.")).toBe("qualitative");
    expect(suggestResearchType("A short essay.")).toBe("other");
  });
});
