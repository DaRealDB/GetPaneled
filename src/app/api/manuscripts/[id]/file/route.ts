import { getCurrentUser } from "@/lib/auth";
import { db } from "@/lib/db";
import { readStoredFile } from "@/lib/storage";

// Private file download: only the project owner, never a public URL.
export async function GET(_: Request, { params }: { params: Promise<{ id: string }> }) {
  const user = await getCurrentUser();
  if (!user) return new Response("Unauthorized", { status: 401 });
  const m = await db.manuscript.findFirst({ where: { id: (await params).id, project: { ownerId: user.id } } });
  if (!m) return new Response("Not found", { status: 404 });
  const data = await readStoredFile(m.storageKey);
  return new Response(new Uint8Array(data), {
    headers: {
      "Content-Type": m.mimeType,
      "Content-Disposition": `attachment; filename*=UTF-8''${encodeURIComponent(m.originalName)}`,
      "Cache-Control": "private, no-store",
      "X-Content-Type-Options": "nosniff",
    },
  });
}
