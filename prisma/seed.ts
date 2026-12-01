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
  insurer: string; policy: string; phone: string; roadside: string; claims: string;
  reminder?: { mode: string; weeksBefore?: number; specificDays?: number };
};

async function main() {
  const reset = process.argv.includes("--reset");
  if (!reset && (await prisma.user.count()) > 0) {
    console.log("Database already has data – skipping seed (run `npm run db:reset` to start over).");
    return;
  }
  await prisma.notificationLog.deleteMany();
  await prisma.reminderRule.deleteMany();
  await prisma.document.deleteMany();
  await prisma.vehicle.deleteMany();
  await prisma.user.deleteMany();
  await prisma.household.deleteMany();

  const h1 = await prisma.household.create({ data: { name: "ליאור ופז", fullName: "ליאור ופז אוחיון", color: "#2E6FDB" } });
  const h2 = await prisma.household.create({ data: { name: "דור והילה", fullName: "דור והילה כהן", color: "#0E9F6E" } });
  const h3 = await prisma.household.create({ data: { name: "הדר ואלדד", fullName: "הדר ואלדד", color: "#D9480F" } });

  // Demo contact details (not real numbers). Dafna has push enabled (simulated);
  // Eldad has no phone, so his reminders fall back to email.
  const dafna = await prisma.user.create({ data: { name: "דפנה כהן", role: "SUPER_ADMIN", phone: "050-000-0001", email: "dafna@example.com", pushSubscription: "simulated" } });
  const users = [
    { name: "ליאור אוחיון", householdId: h1.id, phone: "050-000-0011", email: "lior@example.com" },
    { name: "פז אוחיון", householdId: h1.id, phone: "050-000-0012", email: "paz@example.com" },
    { name: "דור כהן", householdId: h2.id, phone: "050-000-0021", email: "dor@example.com" },
    { name: "הילה כהן", householdId: h2.id, phone: "050-000-0022", email: "hila@example.com" },
    { name: "הדר", householdId: h3.id, phone: "050-000-0031", email: "hadar@example.com" },
    { name: "אלדד", householdId: h3.id, phone: null, email: "eldad@example.com" },
  ];
  for (const u of users) await prisma.user.create({ data: { ...u, role: "HOUSEHOLD_ADMIN" } });

  const fleet: [string, Seed][] = [
    [h1.id, { plate: "8123456", make: "טויוטה", model: "קורולה היברידית", year: 2021, color: "לבן", testDays: 9, insurer: "הראל", policy: "402118839", phone: "03-555-0101", roadside: "03-555-0102", claims: "03-555-0103" }],
    [h1.id, { plate: "6543210", make: "קיה", model: "פיקנטו", year: 2018, color: "אדום", testDays: 142, insurer: "מגדל", policy: "77120934", phone: "03-555-0201", roadside: "03-555-0202", claims: "03-555-0203", reminder: { mode: "WEEKS", weeksBefore: 4 } }],
    [h2.id, { plate: "21345678", make: "יונדאי", model: "טוסון", year: 2022, color: "אפור", testDays: -5, insurer: "הפניקס", policy: "550293811", phone: "03-555-0301", roadside: "03-555-0302", claims: "03-555-0303" }],
    [h2.id, { plate: "7012345", make: "סקודה", model: "אוקטביה", year: 2019, color: "כחול", testDays: 31, insurer: "כלל", policy: "300456712", phone: "03-555-0401", roadside: "03-555-0402", claims: "03-555-0403", reminder: { mode: "DATE", specificDays: 10 } }],
    [h3.id, { plate: "33456789", make: "מאזדה", model: "3", year: 2020, color: "שחור", testDays: 205, insurer: "ביטוח ישיר", policy: "9981234", phone: "03-555-0501", roadside: "03-555-0502", claims: "03-555-0503", reminder: { mode: "WEEKS", weeksBefore: 3 } }],
  ];

  for (const [householdId, s] of fleet) {
    const testExpiry = inDays(s.testDays);
    const insuranceStart = inDays(s.testDays - 365 + 40);
    const insuranceEnd = inDays(s.testDays + 40);
    const v = await prisma.vehicle.create({
      data: {
        plate: s.plate, make: s.make, model: s.model, year: s.year, color: s.color, householdId,
        testExpiry, insuranceCompany: s.insurer, insurancePolicyNo: s.policy, insuranceStart, insuranceEnd,
        insurancePhone: s.phone, roadsidePhone: s.roadside, claimsPhone: s.claims,
        autoFields: JSON.stringify(["plate", "make", "model", "year", "testExpiry", "insuranceCompany", "insurancePolicyNo", "insuranceStart", "insuranceEnd", "insurancePhone", "roadsidePhone", "claimsPhone"]),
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
