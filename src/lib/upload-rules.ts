export const MAX_UPLOAD_BYTES = 25 * 1024 * 1024;

const ALLOWED: Record<string, string> = {
  pdf: "application/pdf",
  docx: "application/vnd.openxmlformats-officedocument.wordprocessingml.document",
};

// Magic bytes: PDF starts with "%PDF", DOCX is a zip ("PK\x03\x04").
const SIGNATURES: Record<string, number[]> = { pdf: [0x25, 0x50, 0x44, 0x46], docx: [0x50, 0x4b, 0x03, 0x04] };

export type UploadCheck = { ok: true; ext: "pdf" | "docx"; mimeType: string } | { ok: false; error: string };

export function validateManuscriptUpload(name: string, size: number, head: Uint8Array): UploadCheck {
  const ext = name.toLowerCase().split(".").pop() ?? "";
  if (!(ext in ALLOWED)) return { ok: false, error: "Only PDF and DOCX manuscripts are supported." };
  if (size === 0) return { ok: false, error: "The file is empty." };
  if (size > MAX_UPLOAD_BYTES) return { ok: false, error: "The file is larger than 25 MB." };
  if (!SIGNATURES[ext].every((b, i) => head[i] === b))
    return { ok: false, error: `The file content does not look like a valid .${ext} file.` };
  return { ok: true, ext: ext as "pdf" | "docx", mimeType: ALLOWED[ext] };
}

export type SlidesCheck = { ok: true; ext: "pptx" | "pdf" } | { ok: false; error: string };

export function validateSlidesUpload(name: string, size: number, head: Uint8Array): SlidesCheck {
  const ext = name.toLowerCase().split(".").pop() ?? "";
  if (ext !== "pptx" && ext !== "pdf") return { ok: false, error: "Slides must be a PPTX or PDF file." };
  if (size === 0) return { ok: false, error: "The slides file is empty." };
  if (size > MAX_UPLOAD_BYTES) return { ok: false, error: "The slides file is larger than 25 MB." };
  const sig = ext === "pdf" ? SIGNATURES.pdf : SIGNATURES.docx; // PPTX is a zip like DOCX
  if (!sig.every((b, i) => head[i] === b)) return { ok: false, error: `The slides don't look like a valid .${ext} file.` };
  return { ok: true, ext };
}

const AUDIO: { ext: string; mime: string; test: (h: Uint8Array) => boolean }[] = [
  { ext: "webm", mime: "audio/webm", test: (h) => h[0] === 0x1a && h[1] === 0x45 && h[2] === 0xdf && h[3] === 0xa3 },
  { ext: "ogg", mime: "audio/ogg", test: (h) => String.fromCharCode(...h.subarray(0, 4)) === "OggS" },
  { ext: "wav", mime: "audio/wav", test: (h) => String.fromCharCode(...h.subarray(0, 4)) === "RIFF" && String.fromCharCode(...h.subarray(8, 12)) === "WAVE" },
  { ext: "mp3", mime: "audio/mpeg", test: (h) => String.fromCharCode(...h.subarray(0, 3)) === "ID3" || (h[0] === 0xff && (h[1] & 0xe0) === 0xe0) },
  { ext: "m4a", mime: "audio/mp4", test: (h) => String.fromCharCode(...h.subarray(4, 8)) === "ftyp" },
];

export type AudioCheck = { ok: true; ext: string; mime: string } | { ok: false; error: string };

/** Identifies audio by content, not by the (client-controlled) name or MIME type. Needs the first 12 bytes. */
export function validateAudioUpload(size: number, head: Uint8Array): AudioCheck {
  if (size === 0) return { ok: false, error: "The recording is empty." };
  if (size > MAX_UPLOAD_BYTES) return { ok: false, error: "The recording is larger than 25 MB." };
  const kind = AUDIO.find((a) => a.test(head));
  if (!kind) return { ok: false, error: "Unsupported audio format. Use WebM, OGG, MP3, M4A, or WAV." };
  return { ok: true, ext: kind.ext, mime: kind.mime };
}
