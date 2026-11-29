import { describe, expect, it } from "vitest";
import { allowedNext, followupBudget, sanitizeNext, type ProposedQuestion } from "@/lib/defense/rules";

const session = { strictness: 2, questionCount: 2, panelistIds: ["chair", "method"] };
const known = new Set(["C1", "C2"]);
const q = (over: Partial<ProposedQuestion> = {}): ProposedQuestion => ({
  panelistId: "method", kind: "main", category: "methodological", question: "Why this design?", basis: "quoted", sources: ["C1"], ...over,
});
const turn = (kind: string, panelistId = "chair", answer: string | null = "ans") => ({ kind, panelistId, answer });

describe("followupBudget", () => {
  it("gives strict panels more follow-ups", () => {
    expect(followupBudget(1)).toBe(1);
    expect(followupBudget(5)).toBe(2);
  });
});

describe("allowedNext", () => {
  it("opens with a main question only", () => {
    expect(allowedNext(session, [])).toEqual({ mainAllowed: true, followupAllowed: false, done: false });
  });
  it("is done once main questions and follow-ups are exhausted", () => {
    expect(allowedNext(session, [turn("main"), turn("main"), turn("followup")]).done).toBe(true);
  });
  it("still allows a follow-up on the final main question", () => {
    expect(allowedNext(session, [turn("main"), turn("main")])).toMatchObject({ mainAllowed: false, followupAllowed: true, done: false });
  });
});

describe("sanitizeNext", () => {
  it("keeps follow-ups with the panelist who asked", () => {
    const out = sanitizeNext(session, [turn("main", "chair")], q({ kind: "followup", panelistId: "method" }), known);
    expect(out).toMatchObject({ kind: "followup", panelistId: "chair" });
  });
  it("turns an over-budget follow-up into a main question", () => {
    const out = sanitizeNext(session, [turn("main"), turn("followup")], q({ kind: "followup" }), known);
    expect(out?.kind).toBe("main");
  });
  it("ends the session when a main question is proposed but none remain", () => {
    expect(sanitizeNext(session, [turn("main"), turn("main")], q(), known)).toBeNull();
  });
  it("replaces a panelist who is not on this panel", () => {
    expect(sanitizeNext(session, [], q({ panelistId: "critic" }), known)?.panelistId).toBe("chair");
  });
  it("drops unknown citations and downgrades an ungrounded 'quoted' question", () => {
    expect(sanitizeNext(session, [], q({ sources: ["c2", "C9"] }), known)).toMatchObject({ sources: [2], basis: "quoted" });
    expect(sanitizeNext(session, [], q({ sources: ["C9"] }), known)).toMatchObject({ sources: [], basis: "inferred" });
  });
  it("rejects an empty question", () => {
    expect(sanitizeNext(session, [], q({ question: "  " }), known)).toBeNull();
  });
});
