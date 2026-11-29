// Standard Mode research profile: matches manuscript section headings to profile fields and fills each with an
// excerpt, plus a keyword-based research-type suggestion. No AI. Everything here is a suggestion for the student to
// rewrite and confirm; it is labeled that way in the UI.
import type { ProfileFieldKey, StoredProfile } from "@/lib/manuscript/profile-schema";
import { PROFILE_FIELDS } from "@/lib/manuscript/profile-schema";
import type { ResearchType } from "./types";

type ChunkIn = { ord: number; page: number | null; heading: string | null; text: string };

/** Heading patterns per field, most specific first. Matched case-insensitively against chunk headings. */
const HEADING_RULES: [ProfileFieldKey, RegExp][] = [
  ["terminology", /definition of terms|operational definition|glossary|key terms/i],
  ["hypotheses", /hypothes[ie]s/i],
  ["objectives", /objective|research question|statement of the problem|problem statement/i],
  ["framework", /theoretical|conceptual framework|framework|theory/i],
  ["limitations", /limitation|scope|delimitation/i],
  ["participants", /participant|respondent|population|sampl|locale|subjects/i],
  ["instruments", /instrument|questionnaire|interview guide|data gathering|data collection|procedure|tools/i],
  ["analysis", /statistical treatment|data analysis|analysis of data|treatment of data/i],
  ["design", /research design|methodology|research method|methods\b|development model|software development/i],
  ["findings", /result|finding|presentation of data|summary of findings/i],
  ["conclusions", /conclusion/i],
  ["recommendations", /recommendation/i],
  ["problemAndGap", /background|rationale|significance|research gap|introduction/i],
  ["keyConcepts", /variable|key concept/i],
  ["overview", /abstract|executive summary/i],
];

const EXCERPT = 700;

export function draftProfile(chunks: ChunkIn[], projectTitle: string): StoredProfile {
  const fields = Object.fromEntries(
    (Object.keys(PROFILE_FIELDS) as ProfileFieldKey[]).map((k) => [k, { value: "", basis: "not_found" as const, sources: [] as string[] }]),
  ) as StoredProfile["fields"];

  for (const c of chunks) {
    if (!c.heading) continue;
    const rule = HEADING_RULES.find(([, re]) => re.test(c.heading!));
    if (!rule) continue;
    const f = fields[rule[0]];
    if (f.value.length >= EXCERPT) continue; // enough excerpt for this field; keep first sections
    const text = c.text.replace(/\s+/g, " ").trim();
    f.value = (f.value ? `${f.value} ` : "") + text.slice(0, EXCERPT - f.value.length).trim();
    if (text.length > EXCERPT - 1 && !f.value.endsWith("…")) f.value += "…";
    f.basis = "stated";
    f.sources.push(`C${c.ord}`);
  }
  if (!fields.overview.value) {
    const first = chunks.find((c) => c.text.trim().length > 200);
    if (first) Object.assign(fields.overview, { value: first.text.replace(/\s+/g, " ").slice(0, EXCERPT) + "…", basis: "stated", sources: [`C${first.ord}`] });
  }
  for (const f of Object.values(fields)) if (f.basis === "not_found") f.value = "Not found by section headings. Add it in your own words.";

  return {
    title: projectTitle,
    fields,
    issues: [],
    likelyQuestions: [],
    extractionNotes: "",
    source: "headings",
    researchType: suggestResearchType(chunks.map((c) => c.text).join(" ")),
  };
}

const SIGNALS: [ResearchType, RegExp][] = [
  ["system", /\b(ISO\s?\/?\s?IEC\s?25010|ISO 9126|system usability scale|agile|scrum|waterfall|SDLC|prototype|prototyping|use case|ERD|entity relationship|front-?end|back-?end|database design|software development|mobile app|web-based system|capstone)\b/gi],
  ["experimental", /\b(pre-?test|post-?test|control group|experimental group|quasi-?experimental|treatment group|intervention group|random(ly)? assign)/gi],
  ["qualitative", /\b(thematic analysis|phenomenolog\w*|lived experiences?|semi-?structured interview|focus group discussion|grounded theory|narrative inquiry|coding|themes emerged|colaizzi|braun and clarke)\b/gi],
  ["quantitative", /\b(t-?test|ANOVA|regression|pearson|spearman|chi-?square|likert|weighted mean|standard deviation|cronbach|survey questionnaire|correlational|descriptive-?survey|slovin)\b/gi],
];

/** Keyword counts → a suggested research type. Mixed when both quantitative and qualitative signals are strong. */
export function suggestResearchType(text: string): ResearchType {
  const n = Object.fromEntries(SIGNALS.map(([t, re]) => [t, (text.match(re) ?? []).length])) as Record<string, number>;
  if (n.system >= 4) return "system";
  if (n.experimental >= 3) return "experimental";
  if (n.quantitative >= 3 && n.qualitative >= 3) return "mixed";
  if (n.qualitative >= 3 && n.qualitative > n.quantitative) return "qualitative";
  if (n.quantitative >= 3) return "quantitative";
  return "other";
}
