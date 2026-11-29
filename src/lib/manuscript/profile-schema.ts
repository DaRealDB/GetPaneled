import { z } from "zod/v4";

const basis = z.enum(["stated", "inferred", "not_found"]);
const sources = z.array(z.string()).describe('Chunk labels like "C12" that support this item. Empty if not_found.');

export const profileField = z.strictObject({
  value: z.string().describe("Plain-language summary. If not_found, say what is missing."),
  basis: basis.describe("stated = the manuscript says it; inferred = your reasoning; not_found = absent"),
  sources,
});

export const PROFILE_FIELDS = {
  overview: "Research overview",
  problemAndGap: "Problem and research gap",
  objectives: "Objectives and research questions",
  hypotheses: "Hypotheses",
  keyConcepts: "Key concepts and variables",
  framework: "Theoretical / conceptual framework",
  design: "Research design and rationale",
  participants: "Population, sample, or dataset",
  instruments: "Instruments and procedures",
  analysis: "Data analysis methods",
  findings: "Main findings",
  conclusions: "Conclusions",
  recommendations: "Recommendations",
  limitations: "Limitations and delimitations",
  terminology: "Key terminology and definitions",
} as const;
export type ProfileFieldKey = keyof typeof PROFILE_FIELDS;

const fieldShape = Object.fromEntries(Object.keys(PROFILE_FIELDS).map((k) => [k, profileField])) as Record<
  ProfileFieldKey,
  typeof profileField
>;

export const ISSUE_KINDS = {
  unaddressed_objective: "Objective not addressed in results",
  unsupported_conclusion: "Conclusion not clearly supported",
  method_inconsistency: "Methodology inconsistency",
  unexplained_variable: "Variable introduced but not explained",
  inconsistent_terminology: "Inconsistent terminology",
  missing_definition: "Missing operational definition",
  needs_citation: "Claim may need stronger support",
  unfounded_recommendation: "Recommendation not following from results",
  other: "Other",
} as const;

export const QUESTION_CATEGORIES = [
  "foundational", "conceptual", "methodological", "analytical", "critical",
  "comparative", "practical", "ethical", "reflection",
] as const;

export const profileSchema = z.strictObject({
  title: z.string(),
  fields: z.strictObject(fieldShape),
  issues: z.array(
    z.strictObject({
      kind: z.enum(Object.keys(ISSUE_KINDS) as [keyof typeof ISSUE_KINDS, ...(keyof typeof ISSUE_KINDS)[]]),
      description: z.string(),
      sources,
    }),
  ),
  likelyQuestions: z.array(
    z.strictObject({ question: z.string(), category: z.enum(QUESTION_CATEGORIES), sources }),
  ),
  extractionNotes: z.string().describe("Anything that made the text hard to read (garbled tables, missing sections)."),
});
export type ProfileData = z.infer<typeof profileSchema>;
type Field = z.infer<typeof profileField>;
/** What we store: AI output plus a marker on fields the student corrected. */
export type StoredProfile = Omit<ProfileData, "fields"> & {
  fields: Record<ProfileFieldKey, Field & { edited?: boolean }>;
  /** "ai" = built by the AI provider; "headings" = Standard Mode excerpts matched by section headings. Missing = "ai" (older profiles). */
  source?: "ai" | "headings";
  /** Research type chosen (or suggested) for the Standard question bank. */
  researchType?: import("@/lib/standard/types").ResearchType;
};

/** Drops source labels that don't exist so the UI never shows a fabricated citation. */
export function keepKnownSources(data: ProfileData, known: Set<string>): ProfileData {
  const clean = (s: string[]) => [...new Set(s.map((x) => x.trim().toUpperCase()))].filter((x) => known.has(x));
  return {
    ...data,
    fields: Object.fromEntries(
      Object.entries(data.fields).map(([k, f]) => {
        const srcs = clean(f.sources);
        // "stated" with zero real sources can't be verified; downgrade honestly.
        return [k, { ...f, sources: srcs, basis: f.basis === "stated" && srcs.length === 0 ? "inferred" : f.basis }];
      }),
    ) as ProfileData["fields"],
    issues: data.issues.map((i) => ({ ...i, sources: clean(i.sources) })),
    likelyQuestions: data.likelyQuestions.map((q) => ({ ...q, sources: clean(q.sources) })),
  };
}
