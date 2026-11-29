// Standard Mode report. Pure and versioned. Scores come only from the student's own checklist (self-assessed) or a
// reviewer's checklist (reviewer-assessed); typed answers are never machine-judged. Missing evidence = "Not assessed".
import { QUESTION_BY_ID } from "./bank";
import { elementsFor } from "./engine";
import { TOPICS, type ElementDim, type Topic } from "./types";

export const STD_SCORING_VERSION = "std-2026-11-v1";
/** Credit for an element first covered only in a follow-up or a retry, so recovering still counts but less. */
export const RECOVERED_CREDIT = 0.5;

export const DIM_LABEL: Record<ElementDim, string> = {
  understanding: "Research understanding",
  justification: "Justification of decisions",
  evidence: "Use of evidence",
  accuracy: "Accuracy to the manuscript",
  criticalThinking: "Critical thinking and limitations",
  relevance: "Relevance and implications",
  clarity: "Clarity and organization",
};

export type StdTurnRow = {
  ord: number;
  kind: string; // main | followup | retry
  questionId: string | null;
  question: string;
  category: string;
  outcome: string | null;
  selfCheck: { covered: number[] } | null;
  review: { reviewer: string; covered: number[]; comment?: string } | null;
  assists: { type: string }[];
  answeredAt: Date | null;
};

type Credit = { got: number; of: number };
const pct = (c: Credit | undefined) => (c && c.of > 0 ? Math.round((c.got / c.of) * 100) : null);
const add = (m: Map<string, Credit>, k: string, got: number, of: number) => {
  const c = m.get(k) ?? { got: 0, of: 0 };
  c.got += got;
  c.of += of;
  m.set(k, c);
};

export type StdQuestionResult = {
  ord: number;
  questionId: string;
  text: string;
  topic: Topic;
  outcome: string;
  self: number | null;
  reviewer: number | null;
  missed: string[]; // elements not covered by the end (self view)
  reviewerComment?: string;
};

export type StandardReport = {
  kind: "standard";
  scoringVersion: string;
  bankVersion: string;
  completion: { planned: number; asked: number; answered: number; dontKnow: number; skipped: number; followups: number; hints: number };
  topics: { topic: Topic; label: string; asked: number; self: number | null }[];
  self: { overall: number | null; dims: { dim: ElementDim; label: string; score: number | null }[] };
  reviewer: { name: string; overall: number | null; dims: { dim: ElementDim; label: string; score: number | null }[]; reviewed: number } | null;
  weakTopics: Topic[];
  questions: StdQuestionResult[];
};

export function scoreStandard(turns: StdTurnRow[], opts: { planned: number; strictness: number; bankVersion: string }): StandardReport {
  const ordered = [...turns].sort((a, b) => a.ord - b.ord);
  const selfDims = new Map<string, Credit>();
  const revDims = new Map<string, Credit>();
  const topicCredit = new Map<string, Credit>();
  const topicAsked = new Map<Topic, number>();
  const questions: StdQuestionResult[] = [];
  let reviewerName: string | null = null;
  let reviewed = 0;

  // Group each main question with its retry and follow-ups.
  for (let i = 0; i < ordered.length; i++) {
    const t = ordered[i];
    if (t.kind !== "main" || !t.questionId) continue;
    const q = QUESTION_BY_ID.get(t.questionId);
    if (!q) continue;
    const chain: StdTurnRow[] = [];
    for (let j = i + 1; j < ordered.length && ordered[j].kind !== "main"; j++) chain.push(ordered[j]);
    topicAsked.set(q.topic, (topicAsked.get(q.topic) ?? 0) + 1);
    const els = elementsFor(q, opts.strictness);

    if (t.outcome === "skipped") {
      questions.push({ ord: t.ord, questionId: q.id, text: q.text, topic: q.topic, outcome: "skipped", self: null, reviewer: null, missed: [] });
      continue;
    }

    // Self view: covered in the first answer = full credit; recovered later (retry or a follow-up) = partial.
    const first = new Set(t.outcome === "answered" ? (t.selfCheck?.covered ?? []) : []);
    const recovered = new Set<number>();
    for (const c of chain) {
      if (c.kind === "retry" && c.outcome === "answered") (c.selfCheck?.covered ?? []).forEach((x) => !first.has(x) && recovered.add(x));
      if (c.kind === "followup" && c.outcome === "answered" && c.selfCheck?.covered.includes(0) && c.questionId?.startsWith(`${q.id}#`)) {
        const idx = Number(c.questionId.split("#")[1]);
        if (!first.has(idx)) recovered.add(idx);
      }
    }
    let got = 0;
    els.forEach((e, idx) => {
      const g = first.has(idx) ? 1 : recovered.has(idx) ? RECOVERED_CREDIT : 0;
      got += g;
      add(selfDims, e.dim, g, 1);
    });
    add(topicCredit, q.topic, got, els.length);

    // Reviewer view (if a reviewer marked this question): full credit for each element they ticked.
    const review = t.review ?? chain.find((c) => c.kind === "retry")?.review ?? null;
    let reviewerScore: number | null = null;
    if (review) {
      reviewerName ??= review.reviewer;
      reviewed++;
      let rg = 0;
      els.forEach((e, idx) => {
        const g = review.covered.includes(idx) ? 1 : 0;
        rg += g;
        add(revDims, e.dim, g, 1);
      });
      reviewerScore = Math.round((rg / els.length) * 100);
    }

    questions.push({
      ord: t.ord, questionId: q.id, text: q.text, topic: q.topic,
      outcome: t.outcome === "dont_know" ? (chain.some((c) => c.kind === "retry" && c.outcome === "answered") ? "retried" : "dont_know") : "answered",
      self: Math.round((got / els.length) * 100),
      reviewer: reviewerScore,
      missed: els.filter((_, idx) => !first.has(idx) && !recovered.has(idx)).map((e) => e.text),
      reviewerComment: review?.comment || undefined,
    });
  }

  const scored = questions.filter((x) => x.self !== null);
  const dims = (m: Map<string, Credit>) => (Object.keys(DIM_LABEL) as ElementDim[]).map((dim) => ({ dim, label: DIM_LABEL[dim], score: pct(m.get(dim)) }));
  const avg = (xs: number[]) => (xs.length ? Math.round(xs.reduce((a, b) => a + b, 0) / xs.length) : null);
  const topics = [...topicAsked.entries()].map(([topic, asked]) => ({ topic, label: TOPICS[topic], asked, self: pct(topicCredit.get(topic)) }));

  return {
    kind: "standard",
    scoringVersion: STD_SCORING_VERSION,
    bankVersion: opts.bankVersion,
    completion: {
      planned: opts.planned,
      asked: ordered.filter((t) => t.kind === "main").length,
      answered: questions.filter((x) => x.outcome === "answered" || x.outcome === "retried").length,
      dontKnow: questions.filter((x) => x.outcome === "dont_know").length,
      skipped: questions.filter((x) => x.outcome === "skipped").length,
      followups: ordered.filter((t) => t.kind === "followup").length,
      hints: ordered.reduce((n, t) => n + t.assists.filter((a) => a.type === "hint").length, 0),
    },
    topics,
    self: { overall: avg(scored.map((x) => x.self!)), dims: dims(selfDims) },
    reviewer: reviewerName ? { name: reviewerName, overall: avg(questions.filter((x) => x.reviewer !== null).map((x) => x.reviewer!)), dims: dims(revDims), reviewed } : null,
    weakTopics: topics.filter((t) => t.self !== null && t.self < 60).sort((a, b) => a.self! - b.self!).map((t) => t.topic).slice(0, 3),
    questions,
  };
}
