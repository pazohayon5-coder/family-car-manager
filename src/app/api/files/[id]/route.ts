import { prisma } from "@/lib/db";
import { sampleDocSvg } from "@/lib/sample-docs";
import { isSafeMimeType, readStored } from "@/lib/storage";

/** Serves a vehicle document by its id (same origin, so the app can cache it for offline use). */
export async function GET(_req: Request, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const doc = await prisma.document.findUnique({ where: { id }, include: { vehicle: true } });
  if (!doc) return new Response("Not found", { status: 404 });
  const base = { "X-Content-Type-Options": "nosniff", "Cache-Control": "private, max-age=31536000, immutable" };

  if (doc.filePath.startsWith("sample:")) {
    // Our own drawing; the sandbox makes sure nothing inside an SVG can ever run as a script.
    return new Response(sampleDocSvg(doc.type, doc.vehicle), {
      headers: { ...base, "Content-Type": "image/svg+xml", "Content-Security-Policy": "default-src 'none'; style-src 'unsafe-inline'; sandbox" },
    });
  }
  // Photos and PDFs open in the browser; anything else (e.g. an old SVG/HTML upload) is only offered as a download.
  const safe = isSafeMimeType(doc.mimeType);
  const headers: Record<string, string> = safe
    ? { ...base, "Content-Type": doc.mimeType }
    : {
        ...base,
        "Content-Type": "application/octet-stream",
        "Content-Disposition": `attachment; filename*=UTF-8''${encodeURIComponent(doc.fileName)}`,
        "Content-Security-Policy": "default-src 'none'; sandbox",
      };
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
