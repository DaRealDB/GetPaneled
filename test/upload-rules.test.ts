import { describe, expect, it } from "vitest";
import { MAX_UPLOAD_BYTES, validateManuscriptUpload } from "@/lib/upload-rules";

const PDF = new Uint8Array([0x25, 0x50, 0x44, 0x46, 0x2d]);
const ZIP = new Uint8Array([0x50, 0x4b, 0x03, 0x04]);

describe("validateManuscriptUpload", () => {
  it("accepts real PDF and DOCX", () => {
    expect(validateManuscriptUpload("Thesis.PDF", 100, PDF)).toMatchObject({ ok: true, ext: "pdf" });
    expect(validateManuscriptUpload("ch1.docx", 100, ZIP)).toMatchObject({ ok: true, ext: "docx" });
  });
  it("rejects other extensions, empty and oversize files", () => {
    expect(validateManuscriptUpload("a.exe", 100, PDF).ok).toBe(false);
    expect(validateManuscriptUpload("a.pdf", 0, PDF).ok).toBe(false);
    expect(validateManuscriptUpload("a.pdf", MAX_UPLOAD_BYTES + 1, PDF).ok).toBe(false);
  });
  it("rejects content that does not match the extension", () => {
    expect(validateManuscriptUpload("fake.pdf", 100, ZIP).ok).toBe(false);
    expect(validateManuscriptUpload("fake.docx", 100, PDF).ok).toBe(false);
  });
});
