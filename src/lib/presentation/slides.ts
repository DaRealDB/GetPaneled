import "server-only";
import JSZip from "jszip";
import { extractText, getDocumentProxy } from "unpdf";

export type Slide = { n: number; text: string };

const decode = (s: string) =>
  s.replace(/&lt;/g, "<").replace(/&gt;/g, ">").replace(/&quot;/g, '"').replace(/&apos;/g, "'").replace(/&amp;/g, "&");

/** Text per slide. PPTX: each ppt/slides/slideN.xml, paragraphs joined by newlines. PDF: one page per slide. */
export async function extractSlides(data: Buffer, ext: "pptx" | "pdf"): Promise<Slide[]> {
  if (ext === "pdf") {
    const { text } = await extractText(await getDocumentProxy(new Uint8Array(data)), { mergePages: false });
    return text.map((t, i) => ({ n: i + 1, text: t.replace(/\s+\n/g, "\n").trim() }));
  }
  const zip = await JSZip.loadAsync(data);
  const files = Object.keys(zip.files)
    .map((f) => ({ f, n: Number(f.match(/^ppt\/slides\/slide(\d+)\.xml$/)?.[1]) }))
    .filter((x) => x.n)
    .sort((a, b) => a.n - b.n);
  if (files.length > 300) throw new Error("This deck has more than 300 slides.");
  const slides: Slide[] = [];
  for (const { f, n } of files) {
    const xml = await zip.file(f)!.async("string");
    const paras = [...xml.matchAll(/<a:p>([\s\S]*?)<\/a:p>/g)].map((p) =>
      [...p[1].matchAll(/<a:t>([\s\S]*?)<\/a:t>/g)].map((t) => decode(t[1])).join(""),
    );
    slides.push({ n, text: paras.filter(Boolean).join("\n").trim() });
  }
  return slides;
}
