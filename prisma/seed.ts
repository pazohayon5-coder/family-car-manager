import { PrismaClient } from "@prisma/client";
const prisma = new PrismaClient();

function inDays(n: number) {
  const d = new Date();
  d.setHours(0, 0, 0, 0);
  d.setDate(d.getDate() + n);
  return d;
}
type Seed = {
  plate: string; make: string; model: string; year: number; color: string; testDays: number;
  insurer: string; policy: string; type: string; age: string; who: string; phone: string; roadside: string; claims: string;
  reminder?: { mode: string; weeksBefore?: number; specificDays?: number };
};

const DEMO_PLATES = ["8123456", "6543210", "21345678", "7012345", "33456789"];

async function main() {
  const reset = process.argv.includes("--reset");
  if (!reset && (await prisma.user.count()) > 0) {
    // Refresh an untouched demo database from an older seed (one person per household now),
    // but never touch real data: only when every document is still a built-in sample
    // and the old per-person demo users are still there.
    const oldDemo = await prisma.user.count({ where: { email: "lior@example.com" } });
    const realDocs = await prisma.document.count({ where: { NOT: { filePath: { startsWith: "sample:" } } } });
    const extraCars = await prisma.vehicle.count({ where: { NOT: { plate: { in: DEMO_PLATES } } } });
    if (!(oldDemo && !realDocs && !extraCars)) {
      console.log("Database already has data – skipping seed (run `npm run db:reset` to start over).");
      return;
    }
    console.log("Refreshing untouched demo data to the new layout…");
  }
  await prisma.notificationLog.deleteMany();
  await prisma.reminderRule.deleteMany();
  await prisma.document.deleteMany();
  await prisma.vehicle.deleteMany();
  await prisma.user.deleteMany();
  await prisma.household.deleteMany();

  const h1 = await prisma.household.create({ data: { name: "ליאור ופז", fullName: "ליאור ופז", color: "#2E6FDB" } });
  const h2 = await prisma.household.create({ data: { name: "דור והילה", fullName: "דור והילה", color: "#0E9F6E" } });
  const h3 = await prisma.household.create({ data: { name: "אלעד והדר", fullName: "אלעד והדר", color: "#D9480F" } });

  // One contact per household (demo values, not real numbers). Dafna has push enabled (simulated);
  // אלעד והדר have no phone, so their reminders fall back to email.
  const dafna = await prisma.user.create({ data: { name: "דפנה", role: "SUPER_ADMIN", phone: "050-000-0001", email: "dafna@example.com", pushSubscription: "simulated" } });
  const users = [
    { name: "ליאור ופז", householdId: h1.id, phone: "050-000-0011", email: "lior.paz@example.com" },
    { name: "דור והילה", householdId: h2.id, phone: "050-000-0021", email: "dor.hila@example.com" },
    { name: "אלעד והדר", householdId: h3.id, phone: null, email: "elad.hadar@example.com" },
  ];
  for (const u of users) await prisma.user.create({ data: { ...u, role: "HOUSEHOLD_ADMIN" } });

  const fleet: [string, Seed][] = [
    [h1.id, { plate: "8123456", type: "חובה + מקיף", age: "21", who: "כל נהג", make: "טויוטה", model: "קורולה היברידית", year: 2021, color: "לבן", testDays: 9, insurer: "הראל", policy: "402118839", phone: "03-555-0101", roadside: "03-555-0102", claims: "03-555-0103" }],
    [h1.id, { plate: "6543210", type: "חובה + צד ג׳", age: "24", who: "נהגים נקובים בפוליסה", make: "קיה", model: "פיקנטו", year: 2018, color: "אדום", testDays: 142, insurer: "מגדל", policy: "77120934", phone: "03-555-0201", roadside: "03-555-0202", claims: "03-555-0203", reminder: { mode: "WEEKS", weeksBefore: 4 } }],
    [h2.id, { plate: "21345678", type: "חובה + מקיף", age: "17", who: "כל נהג", make: "יונדאי", model: "טוסון", year: 2022, color: "אפור", testDays: -5, insurer: "הפניקס", policy: "550293811", phone: "03-555-0301", roadside: "03-555-0302", claims: "03-555-0303" }],
    [h2.id, { plate: "7012345", type: "חובה + מקיף", age: "24", who: "בעל הרכב ובני משפחה", make: "סקודה", model: "אוקטביה", year: 2019, color: "כחול", testDays: 31, insurer: "כלל", policy: "300456712", phone: "03-555-0401", roadside: "03-555-0402", claims: "03-555-0403", reminder: { mode: "DATE", specificDays: 10 } }],
    [h3.id, { plate: "33456789", type: "חובה + צד ג׳", age: "30", who: "כל נהג, ותק 2 שנים ומעלה", make: "מאזדה", model: "3", year: 2020, color: "שחור", testDays: 205, insurer: "ביטוח ישיר", policy: "9981234", phone: "03-555-0501", roadside: "03-555-0502", claims: "03-555-0503", reminder: { mode: "WEEKS", weeksBefore: 3 } }],
  ];

  for (const [householdId, s] of fleet) {
    const testExpiry = inDays(s.testDays);
    const insuranceStart = inDays(s.testDays - 365 + 40);
    const insuranceEnd = inDays(s.testDays + 40);
    const v = await prisma.vehicle.create({
      data: {
        plate: s.plate, make: s.make, model: s.model, year: s.year, color: s.color, householdId,
        testExpiry, insuranceCompany: s.insurer, insurancePolicyNo: s.policy, insuranceType: s.type, driverMinAge: s.age, allowedDrivers: s.who, insuranceStart, insuranceEnd,
        insurancePhone: s.phone, roadsidePhone: s.roadside, claimsPhone: s.claims,
        autoFields: JSON.stringify(["plate", "make", "model", "year", "testExpiry", "insuranceCompany", "insurancePolicyNo", "insuranceType", "driverMinAge", "allowedDrivers", "insuranceStart", "insuranceEnd", "insurancePhone", "roadsidePhone", "claimsPhone"]),
      },
    });
    await prisma.document.createMany({
      data: [
        { vehicleId: v.id, type: "TEST", filePath: "sample:TEST", fileName: `רישיון-רכב-${s.plate}.svg`, mimeType: "image/svg+xml" },
        { vehicleId: v.id, type: "INSURANCE", filePath: "sample:INSURANCE", fileName: `ביטוח-${s.plate}.svg`, mimeType: "image/svg+xml" },
      ],
    });
    await prisma.reminderRule.create({
      data: {
        vehicleId: v.id,
        mode: s.reminder?.mode ?? "WEEKS",
        weeksBefore: s.reminder?.weeksBefore ?? 2,
        specificDate: s.reminder?.specificDays != null ? inDays(s.reminder.specificDays) : null,
      },
    });
  }

  console.log(`Seeded: 1 super admin (${dafna.name}), ${users.length} drivers, 3 households, ${fleet.length} vehicles`);
}

main().finally(() => prisma.$disconnect());
