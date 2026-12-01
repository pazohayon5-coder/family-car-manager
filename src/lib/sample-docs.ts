// Sample "documents" for the demo vehicles, rendered on the fly as SVG (no files to store).
import { formatDate, formatPlate } from "./format";

type V = {
  plate: string; make: string; model: string; year: number | null; color: string | null; registeredOwner: string;
  testExpiry: Date; insuranceCompany: string | null; insurancePolicyNo: string | null;
  insuranceType?: string | null; driverMinAge?: string | null; allowedDrivers?: string | null;
  insuranceStart: Date | null; insuranceEnd: Date | null;
  insurancePhone: string | null; roadsidePhone: string | null; claimsPhone: string | null;
};

const esc = (s: string) => s.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");

function frame(title: string, color: string, rows: [string, string][], footer: string) {
  const h = 260 + rows.length * 58;
  const lines = rows
    .map(
      ([k, v], i) => `
    <text x="740" y="${190 + i * 58}" font-size="24" fill="#5b6475" text-anchor="end">${esc(k)}</text>
    <text x="440" y="${190 + i * 58}" font-size="28" font-weight="700" fill="#14213D" text-anchor="end">${esc(v)}</text>`,
    )
    .join("");
  return `<svg xmlns="http://www.w3.org/2000/svg" width="800" height="${h}" viewBox="0 0 800 ${h}" font-family="Rubik, Heebo, Arial, sans-serif">
  <rect width="100%" height="100%" rx="24" fill="#fbfaf6"/>
  <rect width="100%" height="110" rx="24" fill="${color}"/>
  <rect y="86" width="100%" height="24" fill="${color}"/>
  <text x="760" y="70" font-size="38" font-weight="800" fill="#fff" text-anchor="end">${esc(title)}</text>
  <text x="40" y="70" font-size="20" fill="#ffffffcc">מסמך לדוגמה</text>
  ${lines}
  <text x="400" y="${h - 30}" font-size="20" fill="#8a92a3" text-anchor="middle">${esc(footer)}</text>
</svg>`;
}

export function sampleDocSvg(type: string, v: V) {
  if (type === "TEST") {
    return frame("רישיון רכב", "#14213D", [
      ["מספר רכב", formatPlate(v.plate)], ["תוצר", v.make], ["דגם", v.model], ["שנת ייצור", String(v.year ?? "")],
      ["צבע", v.color ?? ""], ["בעלים", v.registeredOwner], ["תוקף הרישיון", formatDate(v.testExpiry)],
    ], "משרד התחבורה · מסמך הדגמה");
  }
  return frame(`ביטוח רכב · ${v.insuranceCompany ?? ""}`, "#B4532A", [
    ["מספר פוליסה", v.insurancePolicyNo ?? ""], ["מספר רכב", formatPlate(v.plate)], ["מבוטח", v.registeredOwner],
    ["סוג ביטוח", v.insuranceType ?? ""], ["גיל נהג מינימלי", v.driverMinAge ? `מגיל ${v.driverMinAge}` : ""], ["רשאים לנהוג", v.allowedDrivers ?? ""],
    ["בתוקף מ־", formatDate(v.insuranceStart)], ["בתוקף עד", formatDate(v.insuranceEnd)],
    ["שירות לקוחות", v.insurancePhone ?? ""], ["גרירה", v.roadsidePhone ?? ""], ["תאונות", v.claimsPhone ?? ""],
  ], "יש להציג מסמך זה לפי דרישה · מסמך הדגמה");
}
