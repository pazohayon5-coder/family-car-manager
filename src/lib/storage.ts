import { mkdir, writeFile } from "fs/promises";
import path from "path";
import crypto from "crypto";

export const UPLOAD_DIR = path.join(process.cwd(), "public", "uploads");

const EXT: Record<string, string> = {
  "image/jpeg": ".jpg",
  "image/png": ".png",
  "image/webp": ".webp",
  "image/heic": ".heic",
  "image/svg+xml": ".svg",
  "application/pdf": ".pdf",
};

export async function saveUpload(file: File, prefix: string) {
  await mkdir(UPLOAD_DIR, { recursive: true });
  const ext = EXT[file.type] || path.extname(file.name) || ".bin";
  const name = `${prefix}-${Date.now()}-${crypto.randomBytes(4).toString("hex")}${ext}`;
  await writeFile(path.join(UPLOAD_DIR, name), Buffer.from(await file.arrayBuffer()));
  return { filePath: name, fileName: file.name || name, mimeType: file.type || "application/octet-stream" };
}

export { fileUrl } from "./format";
