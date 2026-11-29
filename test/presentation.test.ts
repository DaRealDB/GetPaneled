import { describe, expect, it } from "vitest";
import { presentationScore } from "@/lib/presentation/analysis-schema";
import { analyzeDelivery } from "@/lib/presentation/delivery";
import { scoreSession } from "@/lib/readiness/score";
import type { Evaluation } from "@/lib/defense/rubric";
import { validateAudioUpload, validateSlidesUpload } from "@/lib/upload-rules";

const bytes = (...xs: (number | string)[]) =>
  new Uint8Array(xs.flatMap((x) => (typeof x === "string" ? [...x].map((c) => c.charCodeAt(0)) : [x])));

describe("analyzeDelivery", () => {
  const talk = "Um so our study looks at peer tutoring. Uh you know the results show that peer tutoring helps. " +
    "The results show that the tutored group scored higher. The results show that it works. Basically that is it.";

  it("measures pace, fillers and repeated phrases", () => {
    const d = analyzeDelivery(talk, 15, 1); // 15 seconds
    expect(d.words).toBe(37);
    expect(d.wpm).toBe(148);
    expect(d.pace).toBe("typical");
    expect(d.fillers.map((f) => f.word).sort()).toEqual(["basically", "uh", "um", "you know"]);
    expect(d.repeated[0]).toEqual({ phrase: "the results show", count: 3 });
  });
  it("judges timing against the target with a ±15% window", () => {
    expect(analyzeDelivery(talk, 600, 10).timing?.status).toBe("on_target");
    expect(analyzeDelivery(talk, 480, 10).timing?.status).toBe("short");
    expect(analyzeDelivery(talk, 720, 10).timing?.status).toBe("long");
  });
  it("leaves pace and timing unknown without a duration", () => {
    expect(analyzeDelivery(talk, null, 10)).toMatchObject({ wpm: null, pace: null, timing: null });
  });
  it("does not count filler words inside other words", () => {
    expect(analyzeDelivery("The umbrella was actually useful", 10, 1).fillers).toEqual([{ word: "actually", count: 1 }]);
  });
});

describe("upload validation", () => {
  it("identifies audio by content, not by name", () => {
    expect(validateAudioUpload(10, bytes(0x1a, 0x45, 0xdf, 0xa3))).toMatchObject({ ok: true, ext: "webm" });
    expect(validateAudioUpload(10, bytes("OggS"))).toMatchObject({ ok: true, ext: "ogg" });
    expect(validateAudioUpload(10, bytes("RIFF", 0, 0, 0, 0, "WAVE"))).toMatchObject({ ok: true, ext: "wav" });
    expect(validateAudioUpload(10, bytes("ID3"))).toMatchObject({ ok: true, ext: "mp3" });
    expect(validateAudioUpload(10, bytes(0, 0, 0, 0, "ftyp"))).toMatchObject({ ok: true, ext: "m4a" });
    expect(validateAudioUpload(10, bytes("%PDF")).ok).toBe(false);
    expect(validateAudioUpload(0, bytes("OggS")).ok).toBe(false);
  });
  it("accepts PPTX and PDF slides only when content matches", () => {
    expect(validateSlidesUpload("deck.pptx", 10, bytes(0x50, 0x4b, 0x03, 0x04)).ok).toBe(true);
    expect(validateSlidesUpload("deck.pdf", 10, bytes("%PDF")).ok).toBe(true);
    expect(validateSlidesUpload("deck.pptx", 10, bytes("%PDF")).ok).toBe(false);
    expect(validateSlidesUpload("deck.key", 10, bytes(0x50, 0x4b, 0x03, 0x04)).ok).toBe(false);
  });
});

describe("presentation in readiness", () => {
  const s = (n: number | null) => ({ score: n, comment: "" });
  it("averages judged sections only", () => {
    const sections = { introduction: s(5), problem: s(3), objectives: s(null), literature: s(null), methodology: s(null), results: s(null), conclusions: s(null), flow: s(null), clarity: s(null) };
    expect(presentationScore({ sections })).toBe(75);
    expect(presentationScore({ sections: { ...sections, introduction: s(null), problem: s(null) } })).toBeNull();
  });
  it("counts the presentation score at its 10% weight when provided", () => {
    const ev: Evaluation = { scores: { accuracy: 5, understanding: 5, justification: 5, evidence: 5, relevance: 5, clarity: 5, criticalThinking: 5 },
      strengths: "", gaps: "", inconsistencies: "None", rationale: "", betterStructure: "", practiceQuestion: "" };
    const turns = [{ ord: 1, category: "foundational", evaluation: ev }, { ord: 2, category: "methodological", evaluation: ev }, { ord: 3, category: "analytical", evaluation: ev }];
    const r = scoreSession(turns, 0);
    expect(r.assessedWeight).toBe(100);
    expect(r.overall).toBe(90); // 100 on 90% of weight, 0 on the 10% presentation
    expect(scoreSession(turns, null).overall).toBe(100);
  });
});
