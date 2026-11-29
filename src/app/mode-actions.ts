"use server";
import { revalidatePath } from "next/cache";
import { aiReady } from "@/lib/ai/settings";
import { requireUser } from "@/lib/auth";
import { audit, db } from "@/lib/db";
import type { Mode } from "@/lib/mode";

export type ModeState = { error?: string; ok?: string } | undefined;

/** Switching never deletes projects, sessions or the saved key; it only decides how new work runs. */
export async function setMode(_: ModeState, form: FormData): Promise<ModeState> {
  const user = await requireUser();
  const mode = form.get("mode");
  if (mode !== "standard" && mode !== "ai") return { error: "Choose a mode." };
  if (mode === "ai" && !(await aiReady())) return { error: "Set up an AI connection first (below), then switch to AI-Enhanced Mode." };
  await db.user.update({ where: { id: user.id }, data: { mode: mode satisfies Mode } });
  await audit(user.id, `mode.${mode}`);
  revalidatePath("/", "layout");
  return { ok: mode === "ai" ? "AI-Enhanced Mode is on. Nothing is sent to the AI until you start an AI action." : "Standard Mode is on. Nothing will be sent to an AI provider." };
}
