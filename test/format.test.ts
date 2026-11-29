import { describe, expect, it } from "vitest";
import { readable } from "@/lib/format";

describe("readable", () => {
  const chunks = new Map([[2, { page: 4, heading: "3.2 Sampling" }], [7, { page: null, heading: "Results" }]]);
  it("turns chunk labels into page or section references", () => {
    expect(readable("C2 describes purposive sampling (see [C7]).", chunks)).toBe("p. 4 describes purposive sampling (see “Results”).");
  });
  it("falls back for unknown labels and leaves other text alone", () => {
    expect(readable("Per C99, CD-ROM and ABC12 stay.", chunks)).toBe("Per your manuscript, CD-ROM and ABC12 stay.");
  });
});
