// Background jobs run in-process; a server restart mid-job leaves them PENDING/PROCESSING forever.
// Each stage update touches updatedAt, so a job silent for longer than this is treated as interrupted.
export const STALE_AFTER_MS = 15 * 60_000;

export const isRunning = (status: string) => status === "PENDING" || status === "PROCESSING";

export function isStale(job: { status: string; updatedAt: Date }, now = Date.now()) {
  return isRunning(job.status) && now - job.updatedAt.getTime() > STALE_AFTER_MS;
}
