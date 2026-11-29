import "server-only";
import { notFound } from "next/navigation";
import { db } from "./db";

// Every project/file access goes through here. Scoping by ownerId in the query means a
// foreign project id behaves exactly like a missing one (404, no existence leak).
export async function requireOwnedProject(userId: string, projectId: string) {
  const project = await db.researchProject.findFirst({ where: { id: projectId, ownerId: userId } });
  if (!project) notFound();
  return project;
}

export async function requireOwnedSession(userId: string, sessionId: string) {
  const session = await db.defenseSession.findFirst({ where: { id: sessionId, project: { ownerId: userId } } });
  if (!session) notFound();
  return session;
}

export async function requireOwnedPresentation(userId: string, presentationId: string) {
  const p = await db.presentation.findFirst({ where: { id: presentationId, project: { ownerId: userId } } });
  if (!p) notFound();
  return p;
}

export async function requireOwnedManuscript(userId: string, manuscriptId: string) {
  const manuscript = await db.manuscript.findFirst({
    where: { id: manuscriptId, project: { ownerId: userId } },
  });
  if (!manuscript) notFound();
  return manuscript;
}
