export type Mode = "standard" | "ai";
export const MODE_LABEL: Record<Mode, string> = { standard: "Standard Mode", ai: "AI-Enhanced Mode" };
/** A user who hasn't chosen yet is treated as Standard: nothing is ever sent to an AI provider by default. */
export const effectiveMode = (m: string | null | undefined): Mode => (m === "ai" ? "ai" : "standard");
