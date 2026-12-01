// Shared (client + server) formatting helpers.

export function digitsOnly(s: string) {
  return (s || "").replace(/\D/g, "");
}

/** Israeli plate: 7 digits -> 12-345-67, 8 digits -> 123-45-678 */
export function formatPlate(raw: string) {
  const d = digitsOnly(raw);
  if (d.length === 7) return `${d.slice(0, 2)}-${d.slice(2, 5)}-${d.slice(5)}`;
  if (d.length === 8) return `${d.slice(0, 3)}-${d.slice(3, 5)}-${d.slice(5)}`;
  return raw;
}

const DAY = 24 * 60 * 60 * 1000;

export function startOfDay(d: Date) {
  const x = new Date(d);
  x.setHours(0, 0, 0, 0);
  return x;
}

export function daysUntil(date: Date | string, from: Date = new Date()) {
  return Math.round((startOfDay(new Date(date)).getTime() - startOfDay(from).getTime()) / DAY);
}

export function formatDate(date: Date | string | null | undefined) {
  if (!date) return "—";
  const d = new Date(date);
  const dd = String(d.getDate()).padStart(2, "0");
  const mm = String(d.getMonth() + 1).padStart(2, "0");
  return `${dd}/${mm}/${d.getFullYear()}`;
}

export function formatDateTime(date: Date | string) {
  const d = new Date(date);
  return `${formatDate(d)} ${String(d.getHours()).padStart(2, "0")}:${String(d.getMinutes()).padStart(2, "0")}`;
}

/** yyyy-mm-dd for <input type="date"> */
export function toInputDate(date: Date | string | null | undefined) {
  if (!date) return "";
  const d = new Date(date);
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
}

export type TestState = "overdue" | "soon" | "upcoming" | "valid";

export function testState(expiry: Date | string): TestState {
  const days = daysUntil(expiry);
  if (days < 0) return "overdue";
  if (days <= 14) return "soon";
  if (days <= 45) return "upcoming";
  return "valid";
}

export function testLabel(expiry: Date | string) {
  const days = daysUntil(expiry);
  if (days < 0) return `פג לפני ${Math.abs(days)} ימים`;
  if (days === 0) return "פג היום";
  if (days === 1) return "פג מחר";
  if (days <= 60) return `עוד ${days} ימים`;
  const months = Math.round(days / 30);
  return `עוד ${months} חודשים`;
}

export function telHref(phone: string) {
  return `tel:${phone.replace(/[^\d*#+]/g, "")}`;
}

/** Israeli mobile -> international digits for wa.me (0521234567 -> 972521234567) */
export function waNumber(phone: string) {
  const d = digitsOnly(phone);
  if (d.startsWith("972")) return d;
  if (d.startsWith("0")) return "972" + d.slice(1);
  return d;
}

/** URL the browser uses to load an uploaded file (served by /api/files so it also works after `next build`). */
export function fileUrl(filePath: string) {
  return `/api/files/${encodeURIComponent(filePath)}`;
}
