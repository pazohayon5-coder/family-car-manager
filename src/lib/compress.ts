// Shrinks phone photos before upload (hosting limits a request to ~4.5MB and big photos are slow).
const MAX_SIDE = 2200;

export async function compressImage(file: File): Promise<File> {
  if (!/^image\/(jpeg|png|webp)$/.test(file.type) || file.size < 900_000) return file;
  try {
    const bitmap = await createImageBitmap(file);
    const scale = Math.min(1, MAX_SIDE / Math.max(bitmap.width, bitmap.height));
    const canvas = document.createElement("canvas");
    canvas.width = Math.round(bitmap.width * scale);
    canvas.height = Math.round(bitmap.height * scale);
    canvas.getContext("2d")!.drawImage(bitmap, 0, 0, canvas.width, canvas.height);
    const blob = await new Promise<Blob | null>((r) => canvas.toBlob(r, "image/jpeg", 0.85));
    if (!blob || blob.size >= file.size) return file;
    return new File([blob], file.name.replace(/\.\w+$/, "") + ".jpg", { type: "image/jpeg" });
  } catch {
    return file;
  }
}

/** Joins several photographed pages into one tall image, so a multi-page policy stays one document. */
export async function stitchImages(files: File[]): Promise<File> {
  if (files.length === 1) return files[0];
  const bitmaps = await Promise.all(files.map((f) => createImageBitmap(f)));
  const width = Math.min(1600, Math.max(...bitmaps.map((b) => b.width)));
  const heights = bitmaps.map((b) => Math.round((b.height * width) / b.width));
  let total = heights.reduce((a, h) => a + h, 0);
  // Phones refuse very large canvases: keep the whole picture under ~14 million pixels.
  const shrink = Math.min(1, Math.sqrt(14_000_000 / (width * total)));
  const w = Math.round(width * shrink);
  total = Math.round(total * shrink);
  const canvas = document.createElement("canvas");
  canvas.width = w;
  canvas.height = total;
  const ctx = canvas.getContext("2d")!;
  ctx.fillStyle = "#fff";
  ctx.fillRect(0, 0, w, total);
  let y = 0;
  bitmaps.forEach((b, i) => {
    const h = Math.round(heights[i] * shrink);
    ctx.drawImage(b, 0, y, w, h);
    y += h;
  });
  const blob = await new Promise<Blob | null>((r) => canvas.toBlob(r, "image/jpeg", 0.82));
  if (!blob) return files[0];
  return new File([blob], `pages-${files.length}.jpg`, { type: "image/jpeg" });
}
