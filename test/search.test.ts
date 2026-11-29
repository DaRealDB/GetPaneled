// Integration test: needs the docker Postgres (pnpm db:up).
import { afterAll, beforeAll, expect, it } from "vitest";
import { db } from "@/lib/db";
import { searchChunks } from "@/lib/manuscript/search";

const tag = `search-${Date.now()}`;
let manuscriptId: string;
let otherId: string;

beforeAll(async () => {
  const user = await db.user.create({ data: { email: `${tag}@test.local`, passwordHash: "x" } });
  const project = await db.researchProject.create({ data: { ownerId: user.id, title: "P" } });
  const mk = (key: string) =>
    db.manuscript.create({ data: { projectId: project.id, originalName: "m.pdf", mimeType: "application/pdf", sizeBytes: 1, storageKey: `${tag}/${key}` } });
  manuscriptId = (await mk("a")).id;
  otherId = (await mk("b")).id;
  await db.documentChunk.createMany({
    data: [
      { manuscriptId, ord: 1, page: 3, heading: "Introduction", text: "Peer tutoring improves reading outcomes." },
      { manuscriptId, ord: 2, page: 41, heading: "3.2 Sampling", text: "A purposive sample of 120 students was selected from one campus." },
      { manuscriptId: otherId, ord: 1, page: 1, heading: null, text: "Sampling students across many campuses." },
    ],
  });
});

afterAll(async () => {
  await db.user.deleteMany({ where: { email: { startsWith: tag } } });
  await db.$disconnect();
});

it("finds the relevant passage with its page, scoped to one manuscript", async () => {
  const hits = await searchChunks(manuscriptId, "sample students");
  expect(hits.map((h) => [h.ord, h.page])).toEqual([[2, 41]]);
});

it("handles queries with punctuation safely", async () => {
  await expect(searchChunks(manuscriptId, `"why'); DROP TABLE x; --`)).resolves.toEqual([]);
});
