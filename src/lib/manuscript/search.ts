import "server-only";
import { db } from "@/lib/db";

export type ChunkHit = { id: string; ord: number; page: number | null; heading: string | null; text: string; rank: number };

// shortcut: computes to_tsvector per query (fine for one manuscript's few hundred chunks); add a GIN-indexed column if slow.
export function searchChunks(manuscriptId: string, query: string, limit = 6) {
  return db.$queryRaw<ChunkHit[]>`
    SELECT id, ord, page, heading, text,
           ts_rank(to_tsvector('english', coalesce(heading,'') || ' ' || text), websearch_to_tsquery('english', ${query})) AS rank
    FROM "DocumentChunk"
    WHERE "manuscriptId" = ${manuscriptId}
      AND to_tsvector('english', coalesce(heading,'') || ' ' || text) @@ websearch_to_tsquery('english', ${query})
    ORDER BY rank DESC
    LIMIT ${limit}`;
}
