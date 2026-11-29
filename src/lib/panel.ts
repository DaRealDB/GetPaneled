// Panelist identities from the spec (§3.4). Shared by the landing page and the defense room.
export const PANELISTS = [
  { id: "chair", name: "The Chairperson", initials: "CH", color: "#3b82f6", focus: "Coherence, objectives, and contribution",
    style: "Formal and structured; leads the defense and asks big-picture questions about purpose and contribution." },
  { id: "method", name: "The Methodologist", initials: "ME", color: "#14b8a6", focus: "Design, sampling, validity, and analysis",
    style: "Precise and technical; probes design choices, sampling, instruments, validity, reliability, and statistics." },
  { id: "expert", name: "The Subject Expert", initials: "SE", color: "#a78bfa", focus: "Theory, literature, and technical accuracy",
    style: "Knowledgeable and probing about theory, concepts, and how the study fits the literature." },
  { id: "critic", name: "The Critical Examiner", initials: "CE", color: "#f59e0b", focus: "Weaknesses, contradictions, and limitations",
    style: "Skeptical but respectful; tests assumptions, contradictions, and unsupported claims." },
  { id: "practical", name: "The Practical Evaluator", initials: "PE", color: "#f472b6", focus: "Relevance, feasibility, and real-world value",
    style: "Pragmatic; asks how findings apply in practice, who benefits, and what is feasible." },
] as const;
export const DEFAULT_PANEL: PanelistId[] = ["chair", "method", "critic"];
/** Text-to-speech pitch per panelist so voices feel distinct on the same device voice. */
export const VOICE_PITCH: Record<PanelistId, number> = { chair: 1, method: 0.85, expert: 1.1, critic: 0.75, practical: 1.2 };
export const panelist = (id: string) => PANELISTS.find((p) => p.id === id) ?? PANELISTS[0];
export type PanelistId = (typeof PANELISTS)[number]["id"];
