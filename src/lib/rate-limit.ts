// shortcut: in-memory sliding window, per server process; move to Redis/Postgres when running more than one instance.
const hits = new Map<string, number[]>();

export const LIMITS = {
  login: { max: 8, windowMs: 15 * 60_000 }, // per email and per IP
  signup: { max: 5, windowMs: 60 * 60_000 }, // per IP
  ai: { max: 40, windowMs: 10 * 60_000 }, // AI calls per user (answers, hints, retries)
  upload: { max: 15, windowMs: 60 * 60_000 }, // manuscript/presentation uploads per user
} as const;

/** Records a hit and returns whether it is allowed, plus seconds until the oldest hit expires. */
export function rateLimit(key: string, { max, windowMs }: { max: number; windowMs: number }, now = Date.now()) {
  const recent = (hits.get(key) ?? []).filter((t) => now - t < windowMs);
  if (recent.length >= max) {
    hits.set(key, recent);
    return { ok: false as const, retryAfterSec: Math.ceil((recent[0] + windowMs - now) / 1000) };
  }
  recent.push(now);
  hits.set(key, recent);
  if (hits.size > 50_000) for (const [k, v] of hits) if (!v.some((t) => now - t < windowMs)) hits.delete(k); // bound memory
  return { ok: true as const, retryAfterSec: 0 };
}

export const tooMany = (sec: number) => `Too many attempts. Try again in ${sec >= 60 ? `${Math.ceil(sec / 60)} min` : `${sec} s`}.`;
