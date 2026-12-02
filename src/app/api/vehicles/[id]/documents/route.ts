import { prisma } from "@/lib/db";
import { removeStored, saveUpload } from "@/lib/storage";

export async function POST(req: Request, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const f = await req.formData();
  const type = String(f.get("type"));
  const file = f.get("file");
  if (!(file instanceof File) || !file.size || !["TEST", "INSURANCE"].includes(type)) {
    return Response.json({ error: "קובץ לא תקין" }, { status: 400 });
  }
  const v = await prisma.vehicle.findUnique({ where: { id } });
  if (!v) return Response.json({ error: "הרכב לא נמצא" }, { status: 404 });
  const saved = await saveUpload(file, `${v.plate}-${type.toLowerCase()}`);
  const old = await prisma.document.findMany({ where: { vehicleId: id, type }, select: { filePath: true } });
  await prisma.document.deleteMany({ where: { vehicleId: id, type } });
  const doc = await prisma.document.create({ data: { vehicleId: id, type, ...saved } });
  // The replaced file is deleted too, so old copies of the document don't stay in storage.
  await Promise.all(old.map((d) => removeStored(d.filePath)));
  return Response.json(doc);
}
