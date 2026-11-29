// Pure session rules enforced on the server, whatever the model proposes.

export type TurnLite = { kind: string; answer: string | null };
export type ProposedQuestion = {
  panelistId: string;
  kind: "main" | "followup";
  category: string;
  question: string;
  basis: "quoted" | "inferred" | "missing";
  sources: string[];
};

/** Follow-ups allowed per main question; stricter panels push longer. */
export const followupBudget = (strictness: number) => (strictness >= 4 ? 2 : 1);

export function mainAsked(turns: TurnLite[]) {
  return turns.filter((t) => t.kind === "main").length;
}

/** Follow-ups already asked on the latest main question. */
export function followupsInChain(turns: TurnLite[]) {
  let n = 0;
  for (let i = turns.length - 1; i >= 0 && turns[i].kind === "followup"; i--) n++;
  return n;
}

export type SessionShape = { strictness: number; questionCount: number; panelistIds: string[] };

/** What the next turn is allowed to be. "done" when no further question may be asked. */
export function allowedNext(s: SessionShape, turns: TurnLite[]): { mainAllowed: boolean; followupAllowed: boolean; done: boolean } {
  const last = turns.at(-1);
  const followupAllowed = !!last?.answer && followupsInChain(turns) < followupBudget(s.strictness);
  const mainAllowed = mainAsked(turns) < s.questionCount;
  return { mainAllowed, followupAllowed, done: !mainAllowed && !followupAllowed };
}

/**
 * Coerces a model proposal into something the session allows, or null when the session should end.
 * Follow-ups stay with the panelist who asked the previous question.
 */
export function sanitizeNext(
  s: SessionShape,
  turns: (TurnLite & { panelistId: string })[],
  q: ProposedQuestion,
  knownSources: Set<string>,
): (Omit<ProposedQuestion, "sources"> & { sources: number[] }) | null {
  const { mainAllowed, followupAllowed } = allowedNext(s, turns);
  let kind: ProposedQuestion["kind"] = q.kind;
  if (kind === "followup" && !followupAllowed) kind = "main";
  if (kind === "main" && !mainAllowed) return null; // model judged the chain complete and no main questions remain
  const prev = turns.at(-1);
  const panelistId =
    kind === "followup" && prev ? prev.panelistId : s.panelistIds.includes(q.panelistId) ? q.panelistId : s.panelistIds[mainAsked(turns) % s.panelistIds.length];
  const sources = [...new Set(q.sources.map((x) => x.trim().toUpperCase()))].filter((x) => knownSources.has(x)).map((x) => Number(x.slice(1)));
  const basis = q.basis === "quoted" && sources.length === 0 ? "inferred" : q.basis;
  const question = q.question.trim().slice(0, 1200);
  if (!question) return null;
  return { ...q, kind, panelistId, sources, basis, question };
}
