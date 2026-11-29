import type { PanelistId } from "@/lib/panel";

export const RESEARCH_TYPES = {
  quantitative: "Quantitative",
  qualitative: "Qualitative",
  mixed: "Mixed methods",
  experimental: "Experimental / quasi-experimental",
  system: "System / capstone development",
  other: "Other / not sure",
} as const;
export type ResearchType = keyof typeof RESEARCH_TYPES;

/** Question-bank topics, in the order a panel usually walks through a study. */
export const TOPICS = {
  problem: "Research problem and rationale",
  gap: "Research gap and significance",
  literature: "Literature and theory",
  objectives: "Objectives and research questions",
  design: "Research design",
  sampling: "Participants and sampling",
  instruments: "Instruments, validity and reliability",
  ethics: "Data collection and ethics",
  analysis: "Data analysis and statistics",
  results: "Results",
  conclusions: "Conclusions and recommendations",
  limitations: "Limitations",
  implications: "Practical implications",
  unexpected: "Unexpected but fair questions",
} as const;
export type Topic = keyof typeof TOPICS;
export const TOPIC_ORDER = Object.keys(TOPICS) as Topic[];

/** Rubric dimension each expected answer element evidences (same seven dimensions as the AI rubric). */
export type ElementDim = "accuracy" | "understanding" | "justification" | "evidence" | "relevance" | "clarity" | "criticalThinking";

export type AnswerElement = {
  /** What a complete answer includes, phrased as a checklist item. */
  text: string;
  dim: ElementDim;
  /** Follow-up asked when the student says they didn't cover this element. */
  probe?: string;
};

export type BankQuestion = {
  id: string;
  text: string;
  topic: Topic;
  /** Research types it fits; "any" fits all. */
  types: (ResearchType | "any")[];
  difficulty: 1 | 2 | 3 | 4 | 5;
  /** Panelist roles that typically ask it. */
  roles: PanelistId[];
  elements: AnswerElement[];
  hint: string;
  tags?: string[];
  active?: boolean; // default true
};
