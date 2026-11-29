import { Icon } from "./ui";

export type ChunkRef = { ord: number; page: number | null; heading: string | null; text: string };

/** Clickable source chips that reveal the manuscript excerpt. `ords` are DocumentChunk.ord values. */
export function Sources({ ords, chunks }: { ords: number[]; chunks: Map<number, ChunkRef> }) {
  const refs = ords.map((o) => chunks.get(o)).filter((c): c is ChunkRef => !!c);
  if (!refs.length) return null;
  return (
    <div className="mt-3 flex flex-wrap gap-2">
      {refs.map((c) => (
        <details key={c.ord} className="relative">
          <summary className="cursor-pointer list-none rounded-full border border-accent/40 bg-accent/10 px-2.5 py-0.5 text-xs text-accent-2 hover:bg-accent/20">
            <Icon name="doc" className="mr-1 inline h-3 w-3" />
            {c.page ? `p. ${c.page}` : `Part ${c.ord}`}{c.heading ? ` · ${c.heading.slice(0, 36)}` : ""}
          </summary>
          <blockquote className="absolute left-0 z-20 mt-2 w-80 max-w-[80vw] rounded-xl border border-border bg-surface-2 p-3 text-xs leading-relaxed text-muted shadow-2xl">
            {c.text.length > 420 ? c.text.slice(0, 420) + "…" : c.text}
          </blockquote>
        </details>
      ))}
    </div>
  );
}

export const labelsToOrds = (labels: string[]) => labels.map((l) => Number(l.slice(1)));
