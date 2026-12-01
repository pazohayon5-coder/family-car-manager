import { startOfDay } from "./format";

export type ReminderInput = {
  mode: string; // WEEKS | DATE
  weeksBefore: number;
  specificDate?: Date | string | null;
};

export const DEFAULT_REMINDER: ReminderInput = { mode: "WEEKS", weeksBefore: 2 };

export function reminderDate(testExpiry: Date | string, rule?: ReminderInput | null): Date {
  const r = rule ?? DEFAULT_REMINDER;
  if (r.mode === "DATE" && r.specificDate) return startOfDay(new Date(r.specificDate));
  const d = startOfDay(new Date(testExpiry));
  d.setDate(d.getDate() - 7 * (r.weeksBefore || 2));
  return d;
}

export function weeksLabel(n: number) {
  if (n === 1) return "שבוע לפני";
  if (n === 2) return "שבועיים לפני";
  return `${n} שבועות לפני`;
}
