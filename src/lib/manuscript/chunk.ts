export type Segment = { page: number | null; text: string; heading?: boolean };
export type Chunk = { ord: number; page: number | null; heading: string | null; text: string };

const TARGET = 1200;
const SECTION_WORDS =
  /^(abstract|introduction|background|statement of the problem|review of (related )?literature|related (literature|studies)|theoretical framework|conceptual framework|methodology|methods|research design|results|findings|discussion|conclusions?|recommendations|limitations|references|bibliography|appendix|acknowledg(e)?ments)\b/i;

export function isHeadingLine(line: string): boolean {
  const s = line.trim();
  if (s.length < 3 || s.length > 90 || /[.,;:]$/.test(s)) return false;
  const words = s.split(/\s+/).length;
  if (words > 12) return false;
  // Numbered research questions ("2. Is there a significant difference…") look like numbered headings.
  if (/\?$/.test(s) || /^(\d+[.)]\s*)?(what|is|are|how|why|does|do|did|can|which|to what|will|was|were)\b/i.test(s)) return false;
  if (/^(chapter|section|part)\s+([0-9]+|[ivxlc]+|one|two|three|four|five|six)\b/i.test(s)) return true;
  if (/^\d+(\.\d+){0,3}\.?\s+[A-Z]/.test(s) && words <= 10) return true;
  if (SECTION_WORDS.test(s) && words <= 8) return true;
  const letters = s.replace(/[^A-Za-z]/g, "");
  return letters.length >= 4 && letters === letters.toUpperCase() && words >= 1 && words <= 8;
}

/** Splits extracted text into retrieval chunks that never cross a page or a heading. */
export function chunkSegments(segments: Segment[]): Chunk[] {
  const chunks: Chunk[] = [];
  let heading: string | null = null;
  let page: number | null = null;
  let buf: string[] = [];

  const flush = () => {
    const text = buf.join("\n").trim();
    if (text) chunks.push({ ord: chunks.length + 1, page, heading, text });
    buf = [];
  };

  for (const seg of segments) {
    if (seg.page !== page) {
      flush();
      page = seg.page;
    }
    for (const raw of seg.text.split(/\n+/)) {
      const line = raw.replace(/\s+/g, " ").trim();
      if (!line) continue;
      if (seg.heading || isHeadingLine(line)) {
        flush();
        heading = line.slice(0, 120);
        buf.push(line); // keep the heading as text too, so a misdetected heading never loses content
        continue;
      }
      if (buf.join("\n").length + line.length > TARGET) flush();
      buf.push(line);
    }
  }
  flush();
  return chunks;
}
