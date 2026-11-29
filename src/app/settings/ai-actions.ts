"use server";
import { revalidatePath } from "next/cache";
import { z } from "zod/v4";
import { MODELS } from "@/lib/ai/models";
import { getAI, redact } from "@/lib/ai/provider";
import { readAISettings, writeAISettings } from "@/lib/ai/settings";
import { clearApiKey, setApiKey } from "@/lib/ai/vault";
import { requireUser } from "@/lib/auth";
import { audit, db } from "@/lib/db";
import { DESKTOP } from "@/lib/desktop";

export type AIFormState = { error?: string; ok?: string } | undefined;

const input = z.object({
  provider: z.enum(["anthropic", "claude-cli"]),
  apiKey: z.string().trim().max(400),
  model: z.enum(MODELS),
});

export async function saveAISettings(_: AIFormState, form: FormData): Promise<AIFormState> {
  const user = await requireUser();
  if (!DESKTOP) return { error: "AI settings can only be changed in the desktop app." };
  const parsed = input.safeParse({ provider: form.get("provider"), apiKey: form.get("apiKey") ?? "", model: form.get("model") ?? readAISettings().model ?? MODELS[0] });
  if (!parsed.success) return { error: "Check the fields and try again." };
  const { provider, apiKey, model } = parsed.data;
  if (apiKey) {
    if (!apiKey.startsWith("sk-ant-")) return { error: "That doesn't look like an Anthropic API key. It should start with sk-ant-." };
    try {
      await setApiKey(apiKey); // encrypted by the OS credential store in the main process; never written here
    } catch (e) {
      return { error: e instanceof Error ? redact(e.message) : "Couldn't save the key securely." };
    }
    await audit(user.id, "ai.key_saved");
  }
  writeAISettings({ provider, model });
  revalidatePath("/", "layout");
  return { ok: apiKey ? "Key saved securely. Use “Validate” to check it works." : "Saved." };
}

export async function removeApiKey(): Promise<AIFormState> {
  const user = await requireUser();
  if (!DESKTOP) return { error: "Only available in the desktop app." };
  try {
    await clearApiKey();
  } catch (e) {
    return { error: e instanceof Error ? e.message : "Couldn't remove the key." };
  }
  await audit(user.id, "ai.key_removed");
  // Without a key, AI-Enhanced Mode can't run; say so instead of failing later.
  const switched = user.mode === "ai" && readAISettings().provider !== "claude-cli";
  if (switched) await db.user.update({ where: { id: user.id }, data: { mode: "standard" } });
  revalidatePath("/", "layout");
  return { ok: switched ? "Key removed. You're back in Standard Mode; your projects and sessions are unchanged." : "Key removed." };
}

/** User-initiated connection check: one tiny request to the configured provider. */
export async function testAI(): Promise<AIFormState> {
  const user = await requireUser();
  if (!DESKTOP) return { error: "Only available in the desktop app." };
  try {
    const ai = getAI({ mode: "ai", task: "connection_test", userId: user.id }); // explicit user action, so allowed in either mode
    const r = await ai.generateJson({ system: "Reply with the JSON requested.", prompt: "Say OK.", schema: z.object({ reply: z.string() }) });
    return { ok: `Connected to ${ai.label}. It replied: “${r.reply.slice(0, 40)}”` };
  } catch (e) {
    return { error: e instanceof Error ? redact(e.message) : "The connection check failed." };
  }
}
