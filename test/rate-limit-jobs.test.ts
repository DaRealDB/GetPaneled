import { describe, expect, it } from "vitest";
import { isStale, STALE_AFTER_MS } from "@/lib/jobs";
import { rateLimit } from "@/lib/rate-limit";

describe("rateLimit", () => {
  const rule = { max: 3, windowMs: 60_000 };
  it("allows up to max hits per window, then reports when to retry", () => {
    const key = `t-${Math.random()}`;
    const t0 = 1_000_000;
    expect([0, 1, 2].map((i) => rateLimit(key, rule, t0 + i * 1000).ok)).toEqual([true, true, true]);
    expect(rateLimit(key, rule, t0 + 5000)).toEqual({ ok: false, retryAfterSec: 55 });
  });
  it("frees capacity as old hits leave the window, and keys are independent", () => {
    const key = `t-${Math.random()}`;
    const t0 = 2_000_000;
    for (let i = 0; i < 3; i++) rateLimit(key, rule, t0);
    expect(rateLimit(key, rule, t0 + 60_001).ok).toBe(true);
    expect(rateLimit(`${key}-other`, rule, t0).ok).toBe(true);
  });
});

describe("isStale", () => {
  const now = 10_000_000_000;
  const ago = (ms: number) => new Date(now - ms);
  it("flags only running jobs that stopped updating", () => {
    expect(isStale({ status: "PROCESSING", updatedAt: ago(STALE_AFTER_MS + 1) }, now)).toBe(true);
    expect(isStale({ status: "PENDING", updatedAt: ago(STALE_AFTER_MS + 1) }, now)).toBe(true);
    expect(isStale({ status: "PROCESSING", updatedAt: ago(60_000) }, now)).toBe(false);
    expect(isStale({ status: "READY", updatedAt: ago(STALE_AFTER_MS * 10) }, now)).toBe(false);
    expect(isStale({ status: "FAILED", updatedAt: ago(STALE_AFTER_MS * 10) }, now)).toBe(false);
  });
});
