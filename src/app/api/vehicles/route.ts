import { prisma } from "@/lib/db";
import { digitsOnly } from "@/lib/format";
import { saveUpload } from "@/lib/storage";

function date(v: FormDataEntryValue | null) {
  const s = v ? String(v) : "";
  const d = s ? new Date(s) : null;
  return d && !isNaN(d.getTime()) ? d : null;
}
function str(v: FormDataEntryValue | null) {
  const s = v ? String(v).trim() : "";
  return s || null;
}

export async function POST(req: Request) {
  const f = await req.formData();
  const plate = digitsOnly(String(f.get("plate") || ""));
  const testExpiry = date(f.get("testExpiry"));
  if (plate.length < 5 || !testExpiry) {
    return Response.json({ error: "חסר מספר רכב או תאריך טסט" }, { status: 400 });
  }
  if (await prisma.vehicle.findUnique({ where: { plate } })) {
    return Response.json({ error: "רכב עם מספר זה כבר קיים" }, { status: 409 });
  }
  const householdId = str(f.get("householdId"));
  const vehicle = await prisma.vehicle.create({
    data: {
      plate,
      make: str(f.get("make")) || "לא ידוע",
      model: str(f.get("model")) || "",
      year: f.get("year") ? Math.trunc(Number(f.get("year"))) || null : null,
      householdId: householdId === "custom" ? null : householdId,
      customDrivers: householdId === "custom" ? str(f.get("customDrivers")) : null,
      testExpiry,
      insuranceCompany: str(f.get("insuranceCompany")),
      insurancePolicyNo: str(f.get("insurancePolicyNo")),
      insuranceType: str(f.get("insuranceType")),
      driverMinAge: str(f.get("driverMinAge")),
      allowedDrivers: str(f.get("allowedDrivers")),
      insuranceStart: date(f.get("insuranceStart")),
      insuranceEnd: date(f.get("insuranceEnd")),
      insurancePhone: str(f.get("insurancePhone")),
      roadsidePhone: str(f.get("roadsidePhone")),
      claimsPhone: str(f.get("claimsPhone")),
      autoFields: String(f.get("autoFields") || "[]"),
      reminder: { create: { mode: "WEEKS", weeksBefore: 2 } },
    },
  });
  for (const [key, type] of [["test", "TEST"], ["insurance", "INSURANCE"]] as const) {
    const file = f.get(key);
    if (file instanceof File && file.size) {
      const saved = await saveUpload(file, `${plate}-${type.toLowerCase()}`);
      await prisma.document.create({ data: { vehicleId: vehicle.id, type, ...saved } });
    }
  }
  return Response.json({ id: vehicle.id });
}
