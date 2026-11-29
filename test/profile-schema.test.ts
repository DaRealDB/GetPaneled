import { describe, expect, it } from "vitest";
import { keepKnownSources, PROFILE_FIELDS, profileSchema, type ProfileData } from "@/lib/manuscript/profile-schema";

const field = (basis: "stated" | "inferred" | "not_found", sources: string[]) => ({ value: "v", basis, sources });

function sample(): ProfileData {
  const fields = Object.fromEntries(Object.keys(PROFILE_FIELDS).map((k) => [k, field("inferred", [])])) as ProfileData["fields"];
  fields.design = field("stated", ["C2", "c2 ", "C99"]);
  fields.findings = field("stated", ["C404"]);
  return {
    title: "t",
    fields,
    issues: [{ kind: "needs_citation", description: "d", sources: ["C1", "C77"] }],
    likelyQuestions: [{ question: "q", category: "methodological", sources: ["C3"] }],
    extractionNotes: "",
  };
}

describe("keepKnownSources", () => {
  it("keeps only real chunk labels, normalised and de-duplicated", () => {
    const out = keepKnownSources(sample(), new Set(["C1", "C2", "C3"]));
    expect(out.fields.design.sources).toEqual(["C2"]);
    expect(out.issues[0].sources).toEqual(["C1"]);
    expect(out.likelyQuestions[0].sources).toEqual(["C3"]);
  });
  it("downgrades 'stated' claims whose citations were all invalid", () => {
    const out = keepKnownSources(sample(), new Set(["C1", "C2", "C3"]));
    expect(out.fields.findings).toMatchObject({ basis: "inferred", sources: [] });
    expect(out.fields.design.basis).toBe("stated");
  });
  it("the schema accepts its own sample shape", () => {
    expect(profileSchema.safeParse(sample()).success).toBe(true);
  });
});
