const date = new Intl.DateTimeFormat(undefined, { dateStyle: "medium" });
const dateTime = new Intl.DateTimeFormat(undefined, { dateStyle: "medium", timeStyle: "short" });

/** "Nov 29, 2026" */
export const fmtDate = (d: Date) => date.format(d);
/** "Nov 29, 2026, 12:19 AM" */
export const fmtDateTime = (d: Date) => dateTime.format(d);

type ChunkLoc = { page: number | null; heading: string | null };
/** AI prose sometimes cites chunk labels ("C12"); show them as page/section references instead. */
export function readable(text: string, chunks?: Map<number, ChunkLoc>): string {
  return text.replace(/\[?\bC(\d+)\b\]?/g, (_, n: string) => {
    const c = chunks?.get(Number(n));
    return c?.page ? `p. ${c.page}` : c?.heading ? `“${c.heading}”` : "your manuscript";
  });
}
