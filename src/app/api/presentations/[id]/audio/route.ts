import { getCurrentUser } from "@/lib/auth";
import { db } from "@/lib/db";
import { readStoredFile } from "@/lib/storage";

// Owner-only playback of a consented recording.
export async function GET(_: Request, { params }: { params: Promise<{ id: string }> }) {
  const user = await getCurrentUser();
  if (!user) return new Response("Unauthorized", { status: 401 });
  const p = await db.presentation.findFirst({ where: { id: (await params).id, project: { ownerId: user.id } } });
  if (!p?.audioKey || !p.audioMime) return new Response("Not found", { status: 404 });
  const data = await readStoredFile(p.audioKey);
  return new Response(new Uint8Array(data), {
    headers: { "Content-Type": p.audioMime, "Cache-Control": "private, no-store", "X-Content-Type-Options": "nosniff", "Accept-Ranges": "none" },
  });
}
