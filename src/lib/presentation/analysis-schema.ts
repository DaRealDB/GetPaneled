import { z } from "zod/v4";

export const PRESENTATION_SECTIONS = {
  introduction: "Introduction and research context",
  problem: "Explanation of the problem",
  objectives: "Objectives and research questions",
  literature: "Literature and theoretical grounding",
  methodology: "Methodology explanation",
  results: "Results and interpretation",
  conclusions: "Conclusions and recommendations",
  flow: "Logical flow and transitions",
  clarity: "Clarity and conciseness",
} as const;
export type SectionKey = keyof typeof PRESENTATION_SECTIONS;

export const FLAG_KINDS = {
  unsupported_finding: "Finding not found in the manuscript",
  overstated_conclusion: "Conclusion overstates the results",
  missing_method: "Missing methodology detail",
  terminology: "Inconsistent terminology",
  unaddressed_question: "Research question not addressed",
  dense_slide: "Slide too dense to follow",
  omission: "Important information missing",
} as const;

const section = z.strictObject({
  score: z.int().min(1).max(5).nullable().describe("null when this part could not be judged from the material given"),
  comment: z.string(),
});

export const analysisSchema = z.strictObject({
  summary: z.string().describe("Two or three sentences on how well the presentation represents the study."),
  sections: z.strictObject(Object.fromEntries(Object.keys(PRESENTATION_SECTIONS).map((k) => [k, section])) as Record<SectionKey, typeof section>),
  flags: z.array(
    z.strictObject({
      kind: z.enum(Object.keys(FLAG_KINDS) as [keyof typeof FLAG_KINDS, ...(keyof typeof FLAG_KINDS)[]]),
      slide: z.int().nullable().describe("Slide number, or null if it concerns the spoken part or the whole deck"),
      description: z.string(),
      sources: z.array(z.string()).describe('Manuscript chunk labels like "C12"'),
    }),
  ),
  strengths: z.array(z.string()),
  improvements: z.array(z.string()),
});
export type PresentationAnalysis = z.infer<typeof analysisSchema>;

/** 0–100 presentation communication score from AI section scores, or null if none were judged. */
export function presentationScore(a: Partial<Pick<PresentationAnalysis, "sections">>): number | null {
  if (!a.sections) return null; // Standard Mode presentations have delivery metrics only, no AI section review
  const scores = Object.values(a.sections).map((s) => s.score).filter((s): s is number => s !== null);
  if (!scores.length) return null;
  return Math.round(((scores.reduce((x, y) => x + y, 0) / scores.length - 1) / 4) * 100);
}
