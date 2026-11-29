"use server";
import { isRunning, isStale } from "@/lib/jobs";
import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { after } from "next/server";
import { processManuscript } from "@/lib/manuscript/pipeline";
import { PROFILE_FIELDS, type ProfileFieldKey, type StoredProfile } from "@/lib/manuscript/profile-schema";
import { z } from "zod/v4";
import { LIMITS, rateLimit, tooMany } from "@/lib/rate-limit";
import { requireUser } from "@/lib/auth";
import { requireOwnedManuscript, requireOwnedProject } from "@/lib/authz";
import { audit, db } from "@/lib/db";
import { deleteProjectFiles, deleteStoredFile, saveFile } from "@/lib/storage";
import { validateManuscriptUpload } from "@/lib/upload-rules";
import { RESEARCH_TYPES, type ResearchType } from "@/lib/standard/types";

export type ActionState = { error?: string; ok?: string } | undefined;

const projectInput = z.object({
  title: z.string().trim().min(1, "Give your project a title.").max(300),
  defenseType: z.enum(["THESIS", "CAPSTONE", "DISSERTATION", "RESEARCH"]),
});

export async function createProject(_: ActionState, form: FormData): Promise<ActionState> {
  const user = await requireUser();
  const parsed = projectInput.safeParse(Object.fromEntries(form));
  if (!parsed.success) return { error: parsed.error.issues[0].message };
  const project = await db.researchProject.create({ data: { ...parsed.data, ownerId: user.id } });
  await audit(user.id, "project.create", project.id);
  redirect(`/projects/${project.id}`);
}

export async function renameProject(projectId: string, _: ActionState, form: FormData): Promise<ActionState> {
  const user = await requireUser();
  await requireOwnedProject(user.id, projectId);
  const title = projectInput.shape.title.safeParse(form.get("title"));
  if (!title.success) return { error: title.error.issues[0].message };
  await db.researchProject.update({ where: { id: projectId }, data: { title: title.data } });
  revalidatePath(`/projects/${projectId}`);
  return { ok: "Saved." };
}

export async function setArchived(projectId: string, archived: boolean) {
  const user = await requireUser();
  await requireOwnedProject(user.id, projectId);
  await db.researchProject.update({ where: { id: projectId }, data: { archivedAt: archived ? new Date() : null } });
  await audit(user.id, archived ? "project.archive" : "project.unarchive", projectId);
  revalidatePath("/dashboard");
  revalidatePath(`/projects/${projectId}`);
}

export async function deleteProject(projectId: string) {
  const user = await requireUser();
  await requireOwnedProject(user.id, projectId);
  // Files first: if the DB delete then fails, the user can retry; the reverse would orphan private files.
  await deleteProjectFiles(projectId);
  await db.researchProject.delete({ where: { id: projectId } });
  await audit(user.id, "project.delete", projectId);
  redirect("/dashboard");
}

export async function uploadManuscript(projectId: string, _: ActionState, form: FormData): Promise<ActionState> {
  const user = await requireUser();
  { const l = rateLimit(`upload:${user.id}`, LIMITS.upload); if (!l.ok) return { error: tooMany(l.retryAfterSec) }; }
  await requireOwnedProject(user.id, projectId);
  const file = form.get("file");
  if (!(file instanceof File)) return { error: "Choose a file to upload." };
  const data = Buffer.from(await file.arrayBuffer());
  const check = validateManuscriptUpload(file.name, data.length, data.subarray(0, 8));
  if (!check.ok) return { error: check.error };
  const storageKey = await saveFile(projectId, check.ext, data);
  const manuscript = await db.manuscript.create({
    data: { projectId, originalName: file.name.slice(0, 255), mimeType: check.mimeType, sizeBytes: data.length, storageKey },
  });
  await audit(user.id, "manuscript.upload", manuscript.id);
  // AI analysis only when the student ticked it in AI-Enhanced Mode; otherwise everything stays on this computer.
  const ai = user.mode === "ai" && form.get("analyzeWithAI") === "on" ? { mode: user.mode, userId: user.id } : undefined;
  after(() => processManuscript(manuscript.id, { ai })); // runs after the response; UI polls status
  revalidatePath(`/projects/${projectId}`);
  return { ok: ai ? "Uploaded. AI analysis has started." : "Uploaded. Reading your manuscript…" };
}

export async function retryAnalysis(manuscriptId: string) {
  const user = await requireUser();
  { const l = rateLimit(`ai:${user.id}`, LIMITS.ai); if (!l.ok) throw new Error(tooMany(l.retryAfterSec)); }
  const m = await requireOwnedManuscript(user.id, manuscriptId);
  if (isRunning(m.status) && !isStale(m)) return; // a stale job was interrupted; allow restarting it
  await db.manuscript.update({ where: { id: m.id }, data: { status: "PENDING", errorMessage: null } });
  after(() => processManuscript(m.id));
  revalidatePath(`/projects/${m.projectId}`);
}

/** Explicit AI analysis of an already-uploaded manuscript (AI-Enhanced Mode only). Replaces the current profile. */
export async function analyzeWithAI(manuscriptId: string) {
  const user = await requireUser();
  if (user.mode !== "ai") throw new Error("Switch to AI-Enhanced Mode in Settings to use AI analysis.");
  { const l = rateLimit(`ai:${user.id}`, LIMITS.ai); if (!l.ok) throw new Error(tooMany(l.retryAfterSec)); }
  const m = await requireOwnedManuscript(user.id, manuscriptId);
  if (isRunning(m.status) && !isStale(m)) return;
  await db.manuscript.update({ where: { id: m.id }, data: { status: "PENDING", errorMessage: null } });
  after(() => processManuscript(m.id, { ai: { mode: user.mode, userId: user.id } }));
  await audit(user.id, "manuscript.ai_analysis", m.id);
  revalidatePath(`/projects/${m.projectId}`);
}

export async function saveProfile(manuscriptId: string, _: ActionState, form: FormData): Promise<ActionState> {
  const user = await requireUser();
  const m = await requireOwnedManuscript(user.id, manuscriptId);
  const profile = await db.researchProfile.findUnique({ where: { manuscriptId: m.id } });
  if (!profile) return { error: "No profile to edit yet." };
  const data = profile.data as StoredProfile;
  for (const key of Object.keys(PROFILE_FIELDS) as ProfileFieldKey[]) {
    const v = form.get(key);
    if (typeof v !== "string") continue;
    const value = v.trim().slice(0, 5000);
    if (value !== data.fields[key].value) data.fields[key] = { ...data.fields[key], value, edited: true, basis: value ? data.fields[key].basis === "not_found" ? "stated" : data.fields[key].basis : "not_found" };
  }
  const rt = form.get("researchType");
  if (typeof rt === "string" && rt in RESEARCH_TYPES) data.researchType = rt as ResearchType;
  await db.researchProfile.update({ where: { id: profile.id }, data: { data, userEdited: true, confirmedAt: null } });
  await audit(user.id, "profile.edit", profile.id);
  revalidatePath(`/projects/${m.projectId}/profile`);
  return { ok: "Corrections saved. Confirm the profile when it looks right." };
}

export async function confirmProfile(manuscriptId: string) {
  const user = await requireUser();
  const m = await requireOwnedManuscript(user.id, manuscriptId);
  await db.researchProfile.update({ where: { manuscriptId: m.id }, data: { confirmedAt: new Date() } });
  await audit(user.id, "profile.confirm", m.id);
  revalidatePath(`/projects/${m.projectId}`);
  revalidatePath(`/projects/${m.projectId}/profile`);
}

export async function deleteManuscript(manuscriptId: string) {
  const user = await requireUser();
  const manuscript = await requireOwnedManuscript(user.id, manuscriptId);
  await deleteStoredFile(manuscript.storageKey);
  await db.manuscript.delete({ where: { id: manuscriptId } });
  await audit(user.id, "manuscript.delete", manuscriptId);
  revalidatePath(`/projects/${manuscript.projectId}`);
}
