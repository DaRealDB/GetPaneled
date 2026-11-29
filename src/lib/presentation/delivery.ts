// Delivery observations computed from the transcript, with no AI involved. Framed as communication observations,
// never as a judgment of confidence or ability (spec §3.3).

const FILLERS = ["um", "uh", "erm", "er", "ah", "you know", "i mean", "basically", "actually", "kind of", "sort of"];
const STOP = new Set(["the", "a", "an", "of", "to", "and", "in", "is", "that", "it", "for", "on", "this", "we", "our", "was", "are", "be", "as", "with"]);

export type Delivery = {
  words: number;
  wpm: number | null;
  pace: "slow" | "typical" | "fast" | null;
  fillers: { word: string; count: number }[];
  fillerPer100: number;
  repeated: { phrase: string; count: number }[];
  timing: { actualMin: number; targetMin: number; status: "short" | "on_target" | "long" } | null;
};

const tokens = (t: string) => t.toLowerCase().replace(/[^a-z0-9'\s-]/g, " ").split(/\s+/).filter(Boolean);

export function analyzeDelivery(transcript: string, durationSec: number | null, targetMinutes: number): Delivery {
  const words = tokens(transcript);
  const text = ` ${words.join(" ")} `;
  const fillers = FILLERS.map((f) => ({ word: f, count: text.split(` ${f} `).length - 1 })).filter((f) => f.count > 0).sort((a, b) => b.count - a.count);
  const fillerTotal = fillers.reduce((a, f) => a + f.count, 0);

  const grams = new Map<string, number>();
  for (let i = 0; i + 3 <= words.length; i++) {
    const g = words.slice(i, i + 3);
    if (g.every((w) => STOP.has(w) || FILLERS.includes(w))) continue;
    const key = g.join(" ");
    grams.set(key, (grams.get(key) ?? 0) + 1);
  }
  const repeated = [...grams.entries()].filter(([, c]) => c >= 3).sort((a, b) => b[1] - a[1]).slice(0, 5).map(([phrase, count]) => ({ phrase, count }));

  const minutes = durationSec && durationSec > 0 ? durationSec / 60 : null;
  const wpm = minutes && words.length ? Math.round(words.length / minutes) : null;
  const pace = wpm === null ? null : wpm < 110 ? "slow" : wpm > 170 ? "fast" : "typical";
  const timing = minutes
    ? {
        actualMin: Math.round(minutes * 10) / 10,
        targetMin: targetMinutes,
        status: (minutes < targetMinutes * 0.85 ? "short" : minutes > targetMinutes * 1.15 ? "long" : "on_target") as "short" | "on_target" | "long",
      }
    : null;

  return { words: words.length, wpm, pace, fillers, fillerPer100: words.length ? Math.round((fillerTotal / words.length) * 1000) / 10 : 0, repeated, timing };
}
