"use client";
import { useRouter } from "next/navigation";
import { useEffect } from "react";

/** Re-fetches server data on an interval while a background job is running. */
export function AutoRefresh({ active, ms = 3000 }: { active: boolean; ms?: number }) {
  const router = useRouter();
  useEffect(() => {
    if (!active) return;
    const t = setInterval(() => router.refresh(), ms);
    return () => clearInterval(t);
  }, [active, ms, router]);
  return null;
}
