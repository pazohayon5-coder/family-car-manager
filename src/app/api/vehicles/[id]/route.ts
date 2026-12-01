import { prisma } from "@/lib/db";
import { digitsOnly } from "@/lib/format";

const TEXT = ["make", "model", "insuranceCompany", "insurancePolicyNo", "insuranceType", "driverMinAge", "allowedDrivers", "insurancePhone", "roadsidePhone", "claimsPhone", "customDrivers"] as const;
const DATES = ["testExpiry", "insuranceStart", "insuranceEnd"] as const;

export async function PATCH(req: Request, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const body = (await req.json()) as Record<string, string | null>;
  const current = await prisma.vehicle.findUniqueOrThrow({ where: { id } });
  const data: Record<string, unknown> = {};
  const auto = new Set<string>(JSON.parse(current.autoFields));
  for (const k of TEXT) if (k in body) { data[k] = body[k] || null; auto.delete(k); }
  for (const k of DATES) if (k in body && body[k]) { data[k] = new Date(body[k]!); auto.delete(k); }
  if ("plate" in body && body.plate) { data.plate = digitsOnly(body.plate); auto.delete("plate"); }
  if ("year" in body) { data.year = body.year ? Number(body.year) : null; auto.delete("year"); }
  if ("householdId" in body) data.householdId = body.householdId || null;
  if (data.make === null) delete data.make;
  data.autoFields = JSON.stringify([...auto]);
  const v = await prisma.vehicle.update({ where: { id }, data });
  return Response.json(v);
}

export async function DELETE(_req: Request, { params }: { params: Promise<{ id: string }> }) {
  await prisma.vehicle.delete({ where: { id: (await params).id } });
  return Response.json({ ok: true });
}
