import { readFile } from "fs/promises";
import path from "path";
import { prisma } from "@/lib/db";
import { UPLOAD_DIR } from "@/lib/storage";

export async function GET(_req: Request, { params }: { params: Promise<{ name: string }> }) {
  const name = path.basename(decodeURIComponent((await params).name));
  const doc = await prisma.document.findFirst({ where: { filePath: name } });
  try {
    const data = await readFile(path.join(UPLOAD_DIR, name));
    return new Response(data, {
      headers: {
        "Content-Type": doc?.mimeType || "application/octet-stream",
        "Cache-Control": "private, max-age=31536000, immutable",
      },
    });
  } catch {
    return new Response("Not found", { status: 404 });
  }
}
