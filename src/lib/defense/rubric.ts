import { z } from "zod/v4";

/** Bump when dimensions or their meaning change; stored on every session so old results stay explainable. */
export const RUBRIC_VERSION = "2026-11-v1";

export const DIMENSIONS = {
  accuracy: "Consistent with the research as written",
  understanding: "Shows real comprehension, not recitation",
  justification: "Explains why decisions were made",
  evidence: "Uses findings, literature, or method reasoning",
  relevance: "Answers the actual question",
  clarity: "Organized and understandable",
  criticalThinking: "Recognizes limitations and alternatives",
} as const;
export type Dimension = keyof typeof DIMENSIONS;

export const DIFFICULTY = [
  { name: "Warm-up", desc: "Basic questions with supportive follow-ups" },
  { name: "Standard", desc: "Typical academic defense questions" },
  { name: "Challenging", desc: "Deeper reasoning and methodology justification" },
  { name: "Advanced", desc: "Complex, multi-part, comparative, and critical questions" },
  { name: "Expert Panel", desc: "Demanding questions requiring detailed justification and synthesis" },
] as const;

export const STRICTNESS = [
  { name: "Supportive", desc: "Patient; offers chances to clarify" },
  { name: "Balanced", desc: "Constructive and moderately probing" },
  { name: "Formal", desc: "Expects precise, well-supported answers" },
  { name: "Strict", desc: "Challenges vague responses and asks for justification" },
  { name: "Very Strict", desc: "Persistent, rigorous follow-ups; little tolerance for unsupported claims" },
] as const;

export const CATEGORIES = [
  "foundational", "conceptual", "methodological", "analytical", "critical",
  "comparative", "practical", "ethical", "unexpected", "reflection",
] as const;

const score = z.int().min(1).max(5);
export const evaluationSchema = z.strictObject({
  scores: z.strictObject(Object.fromEntries(Object.keys(DIMENSIONS).map((k) => [k, score])) as Record<Dimension, typeof score>),
  strengths: z.string().describe("What was answered well. Be specific."),
  gaps: z.string().describe("What was missing or weak."),
  inconsistencies: z.string().describe('Any conflict with the manuscript, citing chunk labels. "None" if none.'),
  rationale: z.string().describe("Why the answer received these scores, in 1-3 sentences."),
  betterStructure: z.string().describe("How to structure a stronger answer in their own words. Not a script to memorize."),
  practiceQuestion: z.string().describe("One follow-up question to practice later."),
});
export type Evaluation = z.infer<typeof evaluationSchema>;

export const averageScore = (e: Evaluation) =>
  Object.values(e.scores).reduce((a, b) => a + b, 0) / Object.keys(DIMENSIONS).length;
