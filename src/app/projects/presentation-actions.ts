"use server";
import { effectiveMode } from "@/lib/mode";
import { isRunning, isStale } from "@/lib/jobs";
import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { after } from "next/server";
import { z } from "zod/v4";
import { LIMITS, rateLimit, tooMany } from "@/lib/rate-limit";
import { requireUser } from "@/lib/auth";
import { requireOwnedPresentation, requireOwnedProject } from "@/lib/authz";
import { audit, db } from "@/lib/db";
import { processPresentation } from "@/lib/presentation/pipeline";
import { deleteStoredFile, saveFile } from "@/lib/storage";
import { validateAudioUpload, validateSlidesUpload } from "@/lib/upload-rules";
import type { ActionState } from "./actions";

const input = z.object({
  targetMinutes: z.coerce.number().int().min(3).max(60),
  durationSec: z.coerce.number().int().min(0).max(4 * 3600).optional(),
  transcript: z.string().trim().max(100_000, "The transcript is too long.").optional(),
  transcriptSource: z.enum(["live", "typed"]).optional(),
});

const file = (v: FormDataEntryValue | null) => (v instanceof File && v.size > 0 ? v : null);

export async function submitPresentation(projectId: string, _: ActionState, form: FormData): Promise<ActionState> {
  const user = await requireUser();
  { const l = rateLimit(`upload:${user.id}`, LIMITS.upload); if (!l.ok) return { error: tooMany(l.retryAfterSec) }; }
  await requireOwnedProject(user.id, projectId);
  const parsed = input.safeParse({
    targetMinutes: form.get("targetMinutes"),
    durationSec: form.get("durationSec") || undefined,
    transcript: form.get("transcript") || undefined,
    transcriptSource: form.get("transcriptSource") || undefined,
  });
  if (!parsed.success) return { error: parsed.error.issues[0].message };
  const manuscript = await db.manuscript.findFirst({ where: { projectId }, orderBy: { createdAt: "desc" }, include: { profile: true } });
  if (manuscript?.status !== "READY" || !manuscript.profile?.confirmedAt)
    return { error: "Verify your research profile first, so the presentation can be checked against it." };

  const slides = file(form.get("slides"));
  const audio = file(form.get("audio"));
  if (!slides && !audio && !parsed.data.transcript) return { error: "Add slides, a recording, or a transcript." };
  if (audio && form.get("audioConsent") !== "on") return { error: "Confirm that GetPaneled may store your recording, or remove it." };
  if (audio && !parsed.data.transcript && !slides)
    return { error: "Uploaded recordings can't be transcribed automatically. Add a transcript or slides so there's something to review." };

  // Validate everything before writing anything.
  const slidesData = slides ? Buffer.from(await slides.arrayBuffer()) : null;
  const slidesCheck = slides && slidesData ? validateSlidesUpload(slides.name, slidesData.length, slidesData.subarray(0, 8)) : null;
  if (slidesCheck && !slidesCheck.ok) return { error: slidesCheck.error };
  const audioData = audio ? Buffer.from(await audio.arrayBuffer()) : null;
  const audioCheck = audioData ? validateAudioUpload(audioData.length, audioData.subarray(0, 12)) : null;
  if (audioCheck && !audioCheck.ok) return { error: audioCheck.error };

  const slidesKey = slidesData && slidesCheck?.ok ? await saveFile(projectId, slidesCheck.ext, slidesData) : null;
  const audioKey = audioData && audioCheck?.ok ? await saveFile(projectId, audioCheck.ext, audioData) : null;
  const p = await db.presentation.create({
    data: {
      projectId,
      manuscriptId: manuscript.id,
      slidesName: slides?.name.slice(0, 255) ?? null,
      slidesKey,
      audioKey,
      audioMime: audioCheck?.ok ? audioCheck.mime : null,
      audioConsentAt: audioKey ? new Date() : null,
      transcript: parsed.data.transcript ?? null,
      transcriptSource: parsed.data.transcript ? (parsed.data.transcriptSource ?? "typed") : null,
      durationSec: parsed.data.durationSec ?? null,
      targetMinutes: parsed.data.targetMinutes,
      mode: effectiveMode(user.mode),
    },
  });
  await audit(user.id, "presentation.create", p.id);
  if (audioKey) await audit(user.id, "presentation.audio_consent", p.id);
  after(() => processPresentation(p.id));
  redirect(`/projects/${projectId}/presentation`);
}

export async function retryPresentation(id: string) {
  const user = await requireUser();
  { const l = rateLimit(`ai:${user.id}`, LIMITS.ai); if (!l.ok) throw new Error(tooMany(l.retryAfterSec)); }
  const p = await requireOwnedPresentation(user.id, id);
  if (isRunning(p.status) && !isStale(p)) return; // a stale job was interrupted; allow restarting it
  await db.presentation.update({ where: { id }, data: { status: "PENDING", errorMessage: null } });
  after(() => processPresentation(id));
  revalidatePath(`/projects/${p.projectId}/presentation`);
}

export async function deletePresentation(id: string) {
  const user = await requireUser();
  const p = await requireOwnedPresentation(user.id, id);
  if (p.slidesKey) await deleteStoredFile(p.slidesKey);
  if (p.audioKey) await deleteStoredFile(p.audioKey);
  await db.presentation.delete({ where: { id } });
  await audit(user.id, "presentation.delete", id);
  revalidatePath(`/projects/${p.projectId}`);
  redirect(`/projects/${p.projectId}/presentation`);
}

/** Removes only the stored recording, keeping the transcript and review. */
export async function deleteRecording(id: string) {
  const user = await requireUser();
  const p = await requireOwnedPresentation(user.id, id);
  if (p.audioKey) await deleteStoredFile(p.audioKey);
  await db.presentation.update({ where: { id }, data: { audioKey: null, audioMime: null, audioConsentAt: null } });
  await audit(user.id, "presentation.audio_delete", id);
  revalidatePath(`/projects/${p.projectId}/presentation`);
}
