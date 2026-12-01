import { mkdir, readFile, writeFile } from "fs/promises";
import path from "path";
import crypto from "crypto";
import { del, get, put } from "@vercel/blob";
import { unlink } from "fs/promises";

export { fileUrl } from "./format";

/** Local fallback folder (development only – Vercel's file system is read-only). */
export const UPLOAD_DIR = path.join(process.cwd(), "public", "uploads");

const EXT: Record<string, string> = {
  "image/jpeg": ".jpg",
  "image/png": ".png",
  "image/webp": ".webp",
  "image/heic": ".heic",
  "image/svg+xml": ".svg",
  "application/pdf": ".pdf",
};

/**
 * Saves an uploaded document. Uses Vercel Blob when BLOB_READ_WRITE_TOKEN or BLOB_STORE_ID is set (production),
 * otherwise ./public/uploads (local development). Returns the value stored in Document.filePath.
 */
export async function saveUpload(file: File, prefix: string) {
  const ext = EXT[file.type] || path.extname(file.name) || ".bin";
  const name = `${prefix}-${Date.now()}-${crypto.randomBytes(6).toString("hex")}${ext}`;
  const meta = { fileName: file.name || name, mimeType: file.type || "application/octet-stream" };

  // Vercel Blob: either a classic read-write token, or (newer stores) BLOB_STORE_ID + Vercel's built-in OIDC token.
  if (process.env.BLOB_READ_WRITE_TOKEN || process.env.BLOB_STORE_ID) {
    const body = Buffer.from(await file.arrayBuffer());
    const preferred = process.env.BLOB_ACCESS === "public" ? "public" : "private";
    for (const access of [preferred, preferred === "private" ? "public" : "private"] as const) {
      try {
        const blob = await put(`documents/${name}`, body, { access, contentType: meta.mimeType, addRandomSuffix: true });
        return { filePath: `blob:${access}:${blob.url}`, ...meta };
      } catch (e) {
        console.warn(`Blob upload with access=${access} failed`, e);
      }
    }
    throw new Error("Upload to Vercel Blob failed");
  }

  if (process.env.VERCEL) {
    throw new Error("No Vercel Blob store connected (BLOB_READ_WRITE_TOKEN / BLOB_STORE_ID missing): connect one in the Storage tab");
  }
  await mkdir(UPLOAD_DIR, { recursive: true });
  await writeFile(path.join(UPLOAD_DIR, name), Buffer.from(await file.arrayBuffer()));
  return { filePath: `local:${name}`, ...meta };
}

/** Reads a stored document's bytes (for blob / local storage). */
export async function readStored(filePath: string): Promise<{ body: BodyInit; contentType?: string } | null> {
  if (filePath.startsWith("blob:")) {
    const [, access, ...rest] = filePath.split(":");
    const url = rest.join(":");
    const res = await get(url, { access: access as "public" | "private" });
    if (!res || !res.stream) return null;
    return { body: res.stream, contentType: res.blob.contentType ?? undefined };
  }
  const name = path.basename(filePath.replace(/^local:/, ""));
  try {
    return { body: new Uint8Array(await readFile(path.join(UPLOAD_DIR, name))) };
  } catch {
    return null;
  }
}

/** Deletes a stored document file (best effort: a missing file is not an error). Sample docs have no file. */
export async function removeStored(filePath: string) {
  try {
    if (filePath.startsWith("blob:")) {
      const [, , ...rest] = filePath.split(":");
      await del(rest.join(":"));
    } else if (filePath.startsWith("local:")) {
      await unlink(path.join(UPLOAD_DIR, path.basename(filePath.slice(6))));
    }
  } catch (e) {
    console.warn("Could not delete stored file", filePath, e);
  }
}
