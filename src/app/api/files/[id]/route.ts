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
  let stored: Awaited<ReturnType<typeof readStored>> = null;
  try {
    stored = await readStored(doc.filePath);
  } catch (e) {
    console.error("Reading stored document failed", doc.id, doc.filePath.split(":")[0], e);
    return new Response("Could not read file", { status: 502, headers: { "Cache-Control": "no-store" } });
  }
  if (!stored) return new Response("Not found", { status: 404, headers: { "Cache-Control": "no-store" } });
  return new Response(stored.body, { headers });
}
