import { prisma } from "@/lib/db";

export async function PUT(req: Request, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const b = ((await req.json().catch(() => ({}))) ?? {}) as { mode: string; weeksBefore?: number; specificDate?: string | null };
  const mode = b.mode === "DATE" ? "DATE" : "WEEKS";
  const weeksBefore = Math.min(12, Math.max(1, Number(b.weeksBefore) || 2));
  const specificDate = mode === "DATE" && b.specificDate ? new Date(String(b.specificDate)) : null;
  if (specificDate && isNaN(specificDate.getTime())) return Response.json({ error: "תאריך לא תקין" }, { status: 400 });
  if (!(await prisma.vehicle.findUnique({ where: { id }, select: { id: true } }))) {
    return Response.json({ error: "הרכב לא נמצא" }, { status: 404 });
  }
  const rule = await prisma.reminderRule.upsert({
    where: { vehicleId: id },
    create: { vehicleId: id, mode, weeksBefore, specificDate },
    update: { mode, weeksBefore, specificDate, lastSentFor: null },
  });
  return Response.json(rule);
}
