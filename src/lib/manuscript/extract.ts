import "server-only";
import mammoth from "mammoth";
import { extractText, getDocumentProxy } from "unpdf";
import type { Segment } from "./chunk";

export async function extractSegments(data: Buffer, ext: "pdf" | "docx"): Promise<{ segments: Segment[]; pageCount: number | null }> {
  if (ext === "pdf") {
    const pdf = await getDocumentProxy(new Uint8Array(data));
    const { totalPages, text } = await extractText(pdf, { mergePages: false });
    return { segments: text.map((t, i) => ({ page: i + 1, text: t })), pageCount: totalPages };
  }
  // DOCX has no fixed pages; keep Word heading styles as headings.
  const { value: html } = await mammoth.convertToHtml({ buffer: data });
  const segments: Segment[] = [];
  for (const m of html.matchAll(/<(h[1-6]|p|li|td)[^>]*>([\s\S]*?)<\/\1>/g)) {
    const text = decodeEntities(m[2].replace(/<[^>]+>/g, " ")).trim();
    if (text) segments.push({ page: null, text, heading: m[1].startsWith("h") });
  }
  return { segments, pageCount: null };
}

function decodeEntities(s: string) {
  return s
    .replace(/&nbsp;/g, " ")
    .replace(/&lt;/g, "<")
    .replace(/&gt;/g, ">")
    .replace(/&quot;/g, '"')
    .replace(/&#39;/g, "'")
    .replace(/&amp;/g, "&");
}
