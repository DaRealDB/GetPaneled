import { describe, expect, it } from "vitest";
import { chunkSegments, isHeadingLine } from "@/lib/manuscript/chunk";

describe("isHeadingLine", () => {
  it.each(["CHAPTER 3", "Chapter III Methodology", "3.2 Research Design", "Statement of the Problem", "REVIEW OF RELATED LITERATURE"])(
    "detects %s",
    (s) => expect(isHeadingLine(s)).toBe(true),
  );
  it.each([
    "The respondents were selected randomly.",
    "1. Students who scored above 80 were included in the sample group for analysis.",
    "and",
    "Table",
    "2. Is there a significant difference in posttest scores",
    "1. What are the pretest scores of the two groups",
    "How do learners perceive tutoring?",
  ])(
    "ignores %s",
    (s) => expect(isHeadingLine(s)).toBe(false),
  );
});

describe("chunkSegments", () => {
  it("keeps page numbers and tracks the current heading across pages", () => {
    const chunks = chunkSegments([
      { page: 1, text: "CHAPTER 1\nThis study examines peer tutoring." },
      { page: 2, text: "It uses a quasi-experimental design.\n3.1 Sampling\nWe sampled 120 students." },
    ]);
    expect(chunks.map((c) => [c.ord, c.page, c.heading])).toEqual([
      [1, 1, "CHAPTER 1"],
      [2, 2, "CHAPTER 1"],
      [3, 2, "3.1 Sampling"],
    ]);
    expect(chunks[2].text).toBe("3.1 Sampling\nWe sampled 120 students.");
  });

  it("never drops text, even when consecutive lines look like headings", () => {
    const chunks = chunkSegments([{ page: 1, text: "CHAPTER 1\nINTRODUCTION\nBody text." }]);
    expect(chunks.map((c) => c.text).join("\n")).toBe("CHAPTER 1\nINTRODUCTION\nBody text.");
  });

  it("splits long sections into bounded chunks without losing text", () => {
    const sentence = "Participants completed the validated questionnaire in class. ";
    const long = Array.from({ length: 80 }, () => sentence.trim()).join("\n");
    const chunks = chunkSegments([{ page: 5, text: long }]);
    expect(chunks.length).toBeGreaterThan(1);
    expect(chunks.every((c) => c.text.length <= 1300 && c.page === 5)).toBe(true);
    expect(chunks.map((c) => c.text).join("\n")).toBe(long);
  });

  it("uses DOCX heading flags", () => {
    const chunks = chunkSegments([
      { page: null, text: "Our framework", heading: true },
      { page: null, text: "We apply self-determination theory." },
    ]);
    expect(chunks).toEqual([{ ord: 1, page: null, heading: "Our framework", text: "Our framework\nWe apply self-determination theory." }]);
  });
});
