import { prisma } from "@/lib/db";
import { sampleDocSvg } from "@/lib/sample-docs";
import { readStored } from "@/lib/storage";

/** Serves a vehicle document by its id (same origin, so the app can cache it for offline use). */
export async function GET(_req: Request, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const doc = await prisma.document.findUnique({ where: { id }, include: { vehicle: true } });
  if (!doc) return new Response("Not found", { status: 404 });
  const headers = { "Content-Type": doc.mimeType, "Cache-Control": "private, max-age=31536000, immutable" };

  if (doc.filePath.startsWith("sample:")) {
    return new Response(sampleDocSvg(doc.type, doc.vehicle), { headers });
  }
  const stored = await readStored(doc.filePath);
  if (!stored) return new Response("Not found", { status: 404 });
  return new Response(stored.body, { headers });
}
