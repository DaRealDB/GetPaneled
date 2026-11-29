"use server";
import { revalidatePath } from "next/cache";
import { z } from "zod/v4";
import { getAI } from "@/lib/ai/provider";
import { readAISettings, writeAISettings } from "@/lib/ai/settings";
import { requireUser } from "@/lib/auth";
import { DESKTOP } from "@/lib/desktop";

export type AIFormState = { error?: string; ok?: string } | undefined;

import { MODELS } from "@/lib/ai/models";

const input = z.object({
  provider: z.enum(["anthropic", "claude-cli"]),
  apiKey: z.string().trim().max(400),
  model: z.enum(MODELS),
});

export async function saveAISettings(_: AIFormState, form: FormData): Promise<AIFormState> {
  await requireUser();
  if (!DESKTOP) return { error: "AI settings can only be changed in the desktop app." };
  const parsed = input.safeParse({ provider: form.get("provider"), apiKey: form.get("apiKey") ?? "", model: form.get("model") });
  if (!parsed.success) return { error: "Check the fields and try again." };
  const { provider, apiKey, model } = parsed.data;
  const current = readAISettings();
  const key = apiKey || current.apiKey; // blank field keeps the saved key
  if (provider === "anthropic" && !key) return { error: "Paste your Anthropic API key (it starts with sk-ant-)." };
  if (apiKey && !apiKey.startsWith("sk-ant-")) return { error: "That doesn't look like an Anthropic API key. It should start with sk-ant-." };
  writeAISettings({ provider, apiKey: key, model });
  revalidatePath("/", "layout");
  return { ok: "Saved." };
}

export async function testAI(): Promise<AIFormState> {
  await requireUser();
  if (!DESKTOP) return { error: "Only available in the desktop app." };
  try {
    const r = await getAI().generateJson({ system: "Reply with the JSON requested.", prompt: "Say OK.", schema: z.object({ reply: z.string() }) });
    return { ok: `Connected. The AI replied: “${r.reply.slice(0, 40)}”` };
  } catch (e) {
    return { error: e instanceof Error ? e.message : "The AI test failed." };
  }
}
