import { PrismaClient } from "@prisma/client";
import { mkdir, writeFile } from "fs/promises";
import path from "path";

const prisma = new PrismaClient();
const UPLOADS = path.join(process.cwd(), "public", "uploads");

function inDays(n: number) {
  const d = new Date();
  d.setHours(0, 0, 0, 0);
  d.setDate(d.getDate() + n);
  return d;
}
const fmt = (d: Date) =>
  `${String(d.getDate()).padStart(2, "0")}/${String(d.getMonth() + 1).padStart(2, "0")}/${d.getFullYear()}`;
const plateFmt = (p: string) =>
  p.length === 7 ? `${p.slice(0, 2)}-${p.slice(2, 5)}-${p.slice(5)}` : `${p.slice(0, 3)}-${p.slice(3, 5)}-${p.slice(5)}`;

function svgFrame(title: string, color: string, rows: [string, string][], footer: string) {
  const lines = rows
    .map(
      ([k, v], i) => `
    <text x="740" y="${190 + i * 58}" font-size="24" fill="#5b6475" text-anchor="end">${k}</text>
    <text x="440" y="${190 + i * 58}" font-size="28" font-weight="700" fill="#14213D" text-anchor="end">${v}</text>`,
    )
    .join("");
  return `<svg xmlns="http://www.w3.org/2000/svg" width="800" height="${260 + rows.length * 58}" viewBox="0 0 800 ${260 + rows.length * 58}" font-family="Rubik, Heebo, Arial, sans-serif">
  <rect width="100%" height="100%" rx="24" fill="#fbfaf6"/>
  <rect width="100%" height="110" rx="24" fill="${color}"/>
  <rect y="86" width="100%" height="24" fill="${color}"/>
  <text x="760" y="70" font-size="38" font-weight="800" fill="#fff" text-anchor="end">${title}</text>
  <text x="40" y="70" font-size="20" fill="#ffffffcc">מסמך לדוגמה</text>
  ${lines}
  <text x="400" y="${230 + rows.length * 58}" font-size="20" fill="#8a92a3" text-anchor="middle">${footer}</text>
</svg>`;
}

type Seed = {
  plate: string; make: string; model: string; year: number; color: string; testDays: number;
  insurer: string; policy: string; phone: string; roadside: string; claims: string;
  reminder?: { mode: string; weeksBefore?: number; specificDays?: number };
};

async function main() {
  await prisma.notificationLog.deleteMany();
  await prisma.reminderRule.deleteMany();
  await prisma.document.deleteMany();
  await prisma.vehicle.deleteMany();
  await prisma.user.deleteMany();
  await prisma.household.deleteMany();
  await mkdir(UPLOADS, { recursive: true });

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
    const testSvg = svgFrame("רישיון רכב", "#14213D", [
      ["מספר רכב", plateFmt(s.plate)], ["תוצר", s.make], ["דגם", s.model], ["שנת ייצור", String(s.year)],
      ["צבע", s.color], ["בעלים", "דפנה כהן"], ["תוקף הרישיון", fmt(testExpiry)],
    ], "משרד התחבורה · מסמך הדגמה");
    const insSvg = svgFrame(`ביטוח חובה ומקיף · ${s.insurer}`, "#B4532A", [
      ["מספר פוליסה", s.policy], ["מספר רכב", plateFmt(s.plate)], ["מבוטח", "דפנה כהן"],
      ["בתוקף מ־", fmt(insuranceStart)], ["בתוקף עד", fmt(insuranceEnd)],
      ["שירות לקוחות", s.phone], ["גרירה", s.roadside], ["תאונות", s.claims],
    ], "יש להציג מסמך זה לפי דרישה · מסמך הדגמה");
    await writeFile(path.join(UPLOADS, `seed-test-${s.plate}.svg`), testSvg);
    await writeFile(path.join(UPLOADS, `seed-ins-${s.plate}.svg`), insSvg);
    await prisma.document.createMany({
      data: [
        { vehicleId: v.id, type: "TEST", filePath: `seed-test-${s.plate}.svg`, fileName: `רישיון-רכב-${s.plate}.svg`, mimeType: "image/svg+xml" },
        { vehicleId: v.id, type: "INSURANCE", filePath: `seed-ins-${s.plate}.svg`, fileName: `ביטוח-${s.plate}.svg`, mimeType: "image/svg+xml" },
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
