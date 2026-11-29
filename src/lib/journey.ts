import type { Manuscript, ResearchProfile } from "@prisma/client";
import type { Step } from "@/components/ui";

/** Where a project is in Upload → Analyze → Verify → Present → Defend → Report. Derived from real data only. */
export function projectJourney(
  m: Pick<Manuscript, "status"> | null,
  profile: Pick<ResearchProfile, "confirmedAt"> | null,
  completedSessions = 0,
  presented = false,
): Step[] {
  const uploaded = !!m;
  const analyzed = m?.status === "READY" && !!profile;
  const verified = !!profile?.confirmedAt;
  return [
    { label: "Upload", hint: "Add your manuscript", state: uploaded ? "done" : "current" },
    {
      label: "Analyze",
      hint: m?.status === "FAILED" ? "Needs a retry" : "AI reads your research",
      state: analyzed ? "done" : uploaded ? "current" : "todo",
    },
    { label: "Verify", hint: "Check & correct the profile", state: verified ? "done" : analyzed ? "current" : "todo" },
    { label: "Present", hint: presented ? "Presentation reviewed" : "Optional: slides & talk", state: presented ? "done" : "todo" },
    {
      label: "Defend",
      hint: completedSessions ? `${completedSessions} session${completedSessions > 1 ? "s" : ""} completed` : "Face the panel",
      state: completedSessions ? "done" : verified ? "current" : "todo",
    },
    { label: "Report", hint: completedSessions ? "Review your readiness" : "After your first defense", state: completedSessions ? "done" : "todo" },
  ];
}

/** Progress over required steps; the optional Present step isn't counted. */
export const journeyProgress = (steps: Step[]) => {
  const required = steps.filter((s) => s.label !== "Present");
  const done = required.filter((s) => s.state === "done").length;
  return Math.round((done / required.length) * 100);
};
