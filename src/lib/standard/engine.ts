// Standard Mode simulation rules. Pure and deterministic: same inputs and seed → same questions. No AI anywhere.
import type { PanelistId } from "@/lib/panel";
import { BANK, QUESTION_BY_ID } from "./bank";
import { TOPIC_ORDER, TOPICS, type AnswerElement, type BankQuestion, type ResearchType, type Topic } from "./types";

export type StdConfig = {
  researchType: ResearchType;
  difficulty: number; // 1-5
  strictness: number; // 1-5
  panel: PanelistId[];
  count: number; // main questions
  focus: Topic[]; // weak areas to prioritize (Weakness practice)
  seed: string;
};

export type StdTurn = {
  kind: string; // "main" | "followup" | "retry"
  questionId: string | null; // followups: "<parentId>#<elementIndex>"
  category: string;
  outcome: string | null; // "answered" | "dont_know" | "skipped" | null (pending)
  selfCheck: { covered: number[] } | null;
};

/** Which topics each role leans toward; questions are matched to the panelist who would ask them. */
export const ROLE_TOPICS: Record<PanelistId, Topic[]> = {
  chair: ["problem", "gap", "objectives", "conclusions", "unexpected"],
  method: ["design", "sampling", "instruments", "ethics", "analysis"],
  expert: ["literature", "gap", "results", "objectives"],
  critic: ["limitations", "results", "conclusions", "unexpected", "analysis"],
  practical: ["implications", "conclusions", "ethics", "gap"],
};

/** Follow-up probes allowed after each main question, by strictness. */
export const probeBudget = (strictness: number) => [0, 1, 1, 2, 3][Math.min(Math.max(strictness, 1), 5) - 1];
/** Hints are available unless the panel is Very Strict (and the student allowed hints). */
export const hintsAllowed = (strictness: number, allowHints: boolean) => allowHints && strictness <= 4;
/** Strict panels get a default answer window when the student didn't choose one. */
export const defaultTimer = (strictness: number, chosen: number | null) => chosen || (strictness >= 5 ? 120 : strictness === 4 ? 180 : null);

const ORGANIZED: AnswerElement = { text: "Answer was organized: main point first, then reasons and evidence", dim: "clarity" };
/** Expected elements for a question; Formal and stricter panels also expect an organized answer. */
export function elementsFor(q: BankQuestion, strictness: number): AnswerElement[] {
  return strictness >= 3 ? [...q.elements, ORGANIZED] : q.elements;
}

const fits = (q: BankQuestion, t: ResearchType) => q.active !== false && (q.types.includes("any") || q.types.includes(t) || t === "other");

/** Topics that have at least one question for this research type, in defense order. */
export function applicableTopics(t: ResearchType): Topic[] {
  return TOPIC_ORDER.filter((topic) => BANK.some((q) => q.topic === topic && fits(q, t)));
}

/** The topic for each main-question slot: weak areas first, the rest spread across the defense in order. */
export function planTopics(cfg: StdConfig): Topic[] {
  const all = applicableTopics(cfg.researchType);
  const focus = cfg.focus.filter((t) => all.includes(t));
  const rest = all.filter((t) => !focus.includes(t));
  const plan: Topic[] = [];
  // Weakness drills: alternate focus topics, then fill with others.
  for (let i = 0; plan.length < cfg.count && focus.length && i < cfg.count; i++) plan.push(focus[i % focus.length]);
  const need = cfg.count - plan.length;
  if (need > 0 && rest.length) {
    if (need >= rest.length) for (let i = 0; i < need; i++) plan.push(rest[i % rest.length]);
    else for (let i = 0; i < need; i++) plan.push(rest[need === 1 ? 0 : Math.round((i * (rest.length - 1)) / (need - 1))]);
  }
  return plan;
}

function rng(seed: string) {
  let h = 2166136261;
  for (const c of seed) h = Math.imul(h ^ c.charCodeAt(0), 16777619);
  return () => {
    h = (h + 0x6d2b79f5) | 0;
    let t = Math.imul(h ^ (h >>> 15), 1 | h);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export type NextQuestion =
  | { kind: "main"; question: BankQuestion; panelistId: PanelistId; reason: string }
  | { kind: "followup"; questionId: string; text: string; topic: Topic; panelistId: PanelistId; reason: string }
  | null;

const mainsOf = (turns: StdTurn[]) => turns.filter((t) => t.kind === "main");

/** Pending probes for the latest main (or retry) question: unchecked elements that have a follow-up, within budget. */
function pendingProbe(cfg: StdConfig, turns: StdTurn[]) {
  const lastMainIdx = turns.findLastIndex((t) => t.kind === "main" || t.kind === "retry");
  if (lastMainIdx < 0) return null;
  const main = turns[lastMainIdx];
  if (main.outcome !== "answered" || !main.selfCheck || !main.questionId) return null;
  const q = QUESTION_BY_ID.get(main.questionId);
  if (!q) return null;
  const asked = turns.slice(lastMainIdx + 1).filter((t) => t.kind === "followup");
  if (asked.length >= probeBudget(cfg.strictness)) return null;
  const askedIdx = new Set(asked.map((t) => Number(t.questionId?.split("#")[1])));
  const idx = q.elements.findIndex((e, i) => e.probe && !main.selfCheck!.covered.includes(i) && !askedIdx.has(i));
  return idx < 0 ? null : { q, idx };
}

/** Decides what happens next. Returns null when the session is complete. */
export function nextStep(cfg: StdConfig, turns: StdTurn[]): NextQuestion {
  const last = turns.at(-1);
  if (last && !last.outcome) throw new Error("The current question hasn't been answered yet.");
  if (last && last.outcome === "answered" && !last.selfCheck && last.kind !== "followup") throw new Error("Finish the self-check first.");

  const panelFor = (topic: Topic, slot: number): PanelistId => {
    const fitting = cfg.panel.filter((p) => ROLE_TOPICS[p]?.includes(topic));
    const pool = fitting.length ? fitting : cfg.panel;
    return pool[slot % pool.length];
  };

  const probe = pendingProbe(cfg, turns);
  if (probe) {
    return {
      kind: "followup", questionId: `${probe.q.id}#${probe.idx}`, text: probe.q.elements[probe.idx].probe!, topic: probe.q.topic,
      panelistId: panelFor(probe.q.topic, mainsOf(turns).length + probe.idx),
      reason: `Follow-up · you marked “${probe.q.elements[probe.idx].text}” as not covered`,
    };
  }

  const slot = mainsOf(turns).length;
  const plan = planTopics(cfg);
  if (slot >= plan.length) return null;

  const asked = new Set(turns.filter((t) => t.kind !== "followup").map((t) => t.questionId));
  const pick = (topic: Topic | null, spread: number) =>
    BANK.filter((q) => fits(q, cfg.researchType) && !asked.has(q.id) && (!topic || q.topic === topic) && Math.abs(q.difficulty - cfg.difficulty) <= spread);

  const topic = plan[slot];
  const panelistId = panelFor(topic, slot);
  let pool = pick(topic, 1);
  if (!pool.length) pool = pick(topic, 4);
  if (!pool.length) pool = pick(null, 1); // topic exhausted: stay near the chosen difficulty
  if (!pool.length) pool = pick(null, 4);
  if (!pool.length) return null;

  const r = rng(`${cfg.seed}:${slot}`);
  const scored = pool
    .map((q) => ({ q, s: (q.roles.includes(panelistId) ? 2 : 0) - Math.abs(q.difficulty - cfg.difficulty) + r() }))
    .sort((a, b) => b.s - a.s);
  const question = scored[0].q;
  const reason = `${TOPICS[question.topic]} · Difficulty ${question.difficulty}${cfg.focus.includes(question.topic) ? " · weak area from your last session" : ""}`;
  return { kind: "main", question, panelistId, reason };
}

/** True once every planned main question has been asked and no follow-up is pending. */
export const isComplete = (cfg: StdConfig, turns: StdTurn[]) => {
  const last = turns.at(-1);
  if (last && !last.outcome) return false;
  if (last && last.outcome === "answered" && !last.selfCheck && last.kind !== "followup") return false;
  return nextStep(cfg, turns) === null;
};
