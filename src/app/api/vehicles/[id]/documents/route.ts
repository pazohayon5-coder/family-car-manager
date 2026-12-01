import { prisma } from "@/lib/db";
import { saveUpload } from "@/lib/storage";

export async function POST(req: Request, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const f = await req.formData();
  const type = String(f.get("type"));
  const file = f.get("file");
  if (!(file instanceof File) || !file.size || !["TEST", "INSURANCE"].includes(type)) {
    return Response.json({ error: "קובץ לא תקין" }, { status: 400 });
  }
  const v = await prisma.vehicle.findUniqueOrThrow({ where: { id } });
  const saved = await saveUpload(file, `${v.plate}-${type.toLowerCase()}`);
  await prisma.document.deleteMany({ where: { vehicleId: id, type } });
  const doc = await prisma.document.create({ data: { vehicleId: id, type, ...saved } });
  return Response.json(doc);
}
