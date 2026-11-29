// Integration test: needs the docker Postgres (pnpm db:up) and DATABASE_URL in .env.
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { requireOwnedManuscript, requireOwnedProject } from "@/lib/authz";
import { db } from "@/lib/db";

const tag = `authz-${Date.now()}`;
let owner: string, stranger: string, projectId: string, manuscriptId: string;

beforeAll(async () => {
  owner = (await db.user.create({ data: { email: `${tag}-a@test.local`, passwordHash: "x" } })).id;
  stranger = (await db.user.create({ data: { email: `${tag}-b@test.local`, passwordHash: "x" } })).id;
  projectId = (await db.researchProject.create({ data: { ownerId: owner, title: "P" } })).id;
  manuscriptId = (
    await db.manuscript.create({
      data: { projectId, originalName: "m.pdf", mimeType: "application/pdf", sizeBytes: 1, storageKey: `${tag}/m.pdf` },
    })
  ).id;
});

afterAll(async () => {
  await db.user.deleteMany({ where: { email: { startsWith: tag } } });
  await db.$disconnect();
});

describe("project ownership", () => {
  it("lets the owner through", async () => {
    await expect(requireOwnedProject(owner, projectId)).resolves.toMatchObject({ id: projectId });
    await expect(requireOwnedManuscript(owner, manuscriptId)).resolves.toMatchObject({ id: manuscriptId });
  });
  it("treats another user's project and files as not found", async () => {
    await expect(requireOwnedProject(stranger, projectId)).rejects.toThrow(/NEXT_HTTP_ERROR_FALLBACK;404|NEXT_NOT_FOUND/);
    await expect(requireOwnedManuscript(stranger, manuscriptId)).rejects.toThrow(/NEXT_HTTP_ERROR_FALLBACK;404|NEXT_NOT_FOUND/);
  });
});
