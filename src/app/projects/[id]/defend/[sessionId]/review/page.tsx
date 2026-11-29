import Link from "next/link";
import { notFound } from "next/navigation";
import { PageHeader } from "@/components/ui";
import { requireUser } from "@/lib/auth";
import { requireOwnedSession } from "@/lib/authz";
import { db } from "@/lib/db";
import { QUESTION_BY_ID } from "@/lib/standard/bank";
import { elementsFor } from "@/lib/standard/engine";
import { submitReview } from "@/app/projects/defense-actions";
import { ReviewForm } from "@/app/projects/standard-forms";

/** Reviewer pass for a completed Standard session, done by a classmate or adviser at this computer. */
export default async function ReviewPage({ params }: { params: Promise<{ id: string; sessionId: string }> }) {
  const user = await requireUser();
  const { id, sessionId } = await params;
  const s = await requireOwnedSession(user.id, sessionId);
  if (s.projectId !== id || s.mode !== "standard" || s.status !== "COMPLETED") notFound();
  const turns = await db.defenseTurn.findMany({ where: { sessionId, kind: { in: ["main", "retry"] }, outcome: { in: ["answered"] } }, orderBy: { ord: "asc" } });
  const followups = await db.defenseTurn.findMany({ where: { sessionId, kind: "followup" }, orderBy: { ord: "asc" } });
  const items = turns.flatMap((t) => {
    const q = t.questionId ? QUESTION_BY_ID.get(t.questionId) : undefined;
    if (!q) return [];
    const probes = followups.filter((f) => f.questionId?.startsWith(`${q.id}#`) && f.answer);
    const answer = [t.answer, ...probes.map((f) => `Follow-up: ${f.question}\n${f.answer}`)].filter(Boolean).join("\n\n");
    const review = t.review as { reviewer: string; covered: number[]; comment?: string } | null;
    return [{ turnId: t.id, ord: t.ord, question: t.question, answer: answer || null, elements: elementsFor(q, s.strictness).map((e) => e.text), covered: review?.covered ?? [], comment: review?.comment ?? "" }];
  });
  const existing = (turns.find((t) => t.review)?.review as { reviewer: string } | null)?.reviewer ?? "";

  return (
    <div className="mx-auto max-w-3xl">
      <Link href={`/projects/${id}/defend/${sessionId}`} className="text-sm text-muted hover:text-foreground">← Session</Link>
      <PageHeader eyebrow="Reviewer" title="Review these answers" />
      <div className="card mb-6 text-sm text-muted">
        <p>
          <span className="font-medium text-foreground">For the classmate or adviser:</span> read each answer and tick only what it actually covered.
          The student’s own self-check isn’t shown here, so your view stays independent. Your marks appear on the report as a separate,
          reviewer-assessed score.
        </p>
      </div>
      {items.length === 0 ? (
        <p className="card text-sm text-muted">There are no written answers to review in this session.</p>
      ) : (
        <ReviewForm action={submitReview.bind(null, sessionId)} items={items} reviewer={existing} />
      )}
    </div>
  );
}
