import Link from "next/link";
import { redirect } from "next/navigation";
import { PageHeader } from "@/components/ui";
import { requireUser } from "@/lib/auth";
import { requireOwnedProject } from "@/lib/authz";
import { db } from "@/lib/db";
import { fmtDate } from "@/lib/format";
import { startDefense } from "../../defense-actions";
import { SetupForm } from "../../defense-forms";
import { aiIdentity } from "@/lib/ai/provider";
import { effectiveMode } from "@/lib/mode";
import type { StoredProfile } from "@/lib/manuscript/profile-schema";

export default async function DefenseSetup({ params }: { params: Promise<{ id: string }> }) {
  const user = await requireUser();
  const project = await requireOwnedProject(user.id, (await params).id);
  const manuscript = await db.manuscript.findFirst({ where: { projectId: project.id }, orderBy: { createdAt: "desc" }, include: { profile: true } });
  if (!manuscript?.profile?.confirmedAt) redirect(`/projects/${project.id}`);
  const open = await db.defenseSession.findFirst({ where: { projectId: project.id, status: "IN_PROGRESS" }, orderBy: { startedAt: "desc" } });

  return (
    <div>
      <Link href={`/projects/${project.id}`} className="text-sm text-muted hover:text-foreground">← {project.title}</Link>
      <PageHeader eyebrow="Defense setup" title="Set the stage" />
      {open && (
        <div className="card mb-6 flex flex-wrap items-center justify-between gap-3 border-accent/40 p-4">
          <p className="text-sm">You have an unfinished session from {fmtDate(open.startedAt)}.</p>
          <Link href={`/projects/${project.id}/defend/${open.id}`} className="btn-ghost text-sm">Resume it</Link>
        </div>
      )}
      <SetupForm
        action={startDefense.bind(null, project.id)} mode={effectiveMode(user.mode)}
        researchType={(manuscript.profile.data as StoredProfile).researchType} aiLabel={aiIdentity().label}
      />
    </div>
  );
}
