import { prisma } from "@/lib/db";
import { digitsOnly } from "@/lib/format";
import { removeStored } from "@/lib/storage";

const TEXT = ["make", "model", "insuranceCompany", "insurancePolicyNo", "insuranceType", "driverMinAge", "allowedDrivers", "insurancePhone", "roadsidePhone", "claimsPhone", "customDrivers"] as const;
const DATES = ["testExpiry", "insuranceStart", "insuranceEnd"] as const;

function parseAuto(s: string) {
  try {
    const v = JSON.parse(s);
    return Array.isArray(v) ? v.map(String) : [];
  } catch {
    return [];
  }
}

export async function PATCH(req: Request, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const body = (await req.json().catch(() => null)) as Record<string, unknown> | null;
  if (!body || typeof body !== "object") return Response.json({ error: "בקשה לא תקינה" }, { status: 400 });
  const current = await prisma.vehicle.findUnique({ where: { id } });
  if (!current) return Response.json({ error: "הרכב לא נמצא" }, { status: 404 });
  const text = (k: string) => (body[k] == null ? null : String(body[k]).trim().slice(0, 500) || null);

  const data: Record<string, unknown> = {};
  const auto = new Set<string>(parseAuto(current.autoFields));
  for (const k of TEXT) if (k in body) { data[k] = text(k); auto.delete(k); }
  for (const k of DATES) {
    if (!(k in body) || !body[k]) continue;
    const d = new Date(String(body[k]));
    if (isNaN(d.getTime())) return Response.json({ error: "תאריך לא תקין" }, { status: 400 });
    data[k] = d;
    auto.delete(k);
  }
  if ("plate" in body && body.plate) {
    const plate = digitsOnly(String(body.plate));
    if (plate.length < 5) return Response.json({ error: "מספר רכב לא תקין" }, { status: 400 });
    if (plate !== current.plate && (await prisma.vehicle.findUnique({ where: { plate } }))) {
      return Response.json({ error: "רכב עם מספר זה כבר קיים" }, { status: 409 });
    }
    data.plate = plate;
    auto.delete("plate");
  }
  if ("year" in body) {
    const y = body.year ? Math.trunc(Number(body.year)) : null;
    data.year = y && y > 1900 && y < 2200 ? y : null;
    auto.delete("year");
  }
  if ("householdId" in body) data.householdId = text("householdId");
  if (data.make === null) delete data.make;
  data.autoFields = JSON.stringify([...auto]);
  const v = await prisma.vehicle.update({ where: { id }, data });
  return Response.json(v);
}

export async function DELETE(_req: Request, { params }: { params: Promise<{ id: string }> }) {
  const id = (await params).id;
  if (!(await prisma.vehicle.findUnique({ where: { id }, select: { id: true } }))) {
    return Response.json({ error: "הרכב לא נמצא" }, { status: 404 });
  }
  const docs = await prisma.document.findMany({ where: { vehicleId: id }, select: { filePath: true } });
  // documents, reminder and send log are removed with the vehicle (onDelete: Cascade)
  await prisma.vehicle.delete({ where: { id } });
  await Promise.all(docs.map((d) => removeStored(d.filePath)));
  return Response.json({ ok: true });
}
