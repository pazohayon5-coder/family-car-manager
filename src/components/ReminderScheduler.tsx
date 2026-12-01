"use client";
import { BellRing, CalendarDays, Minus, Plus } from "lucide-react";
import { useRouter } from "next/navigation";
import { useMemo, useState, useTransition } from "react";
import { daysUntil, formatDate, toInputDate } from "@/lib/format";
import { reminderDate, weeksLabel } from "@/lib/reminders";

export function ReminderScheduler({
  vehicleId,
  testExpiry,
  initial,
}: {
  vehicleId: string;
  testExpiry: string;
  initial: { mode: string; weeksBefore: number; specificDate: string | null };
}) {
  const router = useRouter();
  const [mode, setMode] = useState(initial.mode === "DATE" ? "DATE" : "WEEKS");
  const [weeks, setWeeks] = useState(initial.weeksBefore || 2);
  const [date, setDate] = useState(initial.specificDate ? toInputDate(initial.specificDate) : toInputDate(reminderDate(testExpiry)));
  const [saved, setSaved] = useState(true);
  const [pending, start] = useTransition();

  const when = useMemo(() => reminderDate(testExpiry, { mode, weeksBefore: weeks, specificDate: date || null }), [testExpiry, mode, weeks, date]);
  const inDays = daysUntil(when);

  function save(next: { mode: string; weeks: number; date: string }) {
    setSaved(false);
    start(async () => {
      await fetch(`/api/vehicles/${vehicleId}/reminder`, {
        method: "PUT",
        body: JSON.stringify({ mode: next.mode, weeksBefore: next.weeks, specificDate: next.date || null }),
      });
      setSaved(true);
      router.refresh();
    });
  }
  const set = (p: Partial<{ mode: string; weeks: number; date: string }>) => {
    const n = { mode, weeks, date, ...p };
    setMode(n.mode);
    setWeeks(n.weeks);
    setDate(n.date);
    save(n);
  };

  return (
    <section className="rounded-[var(--radius-card)] bg-card p-4 shadow-[var(--shadow-card)] ring-1 ring-line sm:p-5">
      <div className="mb-3 flex items-center justify-between gap-2">
        <h2 className="font-display text-lg font-bold">מתי להזכיר על הטסט</h2>
        <span className="text-xs text-muted" aria-live="polite">{pending || !saved ? "שומר..." : "נשמר"}</span>
      </div>

      <div role="tablist" className="mb-4 grid grid-cols-2 rounded-full bg-paper p-1 text-sm font-medium">
        {[
          ["WEEKS", "שבועות לפני הטסט"],
          ["DATE", "תאריך ספציפי"],
        ].map(([k, label]) => (
          <button
            key={k}
            role="tab"
            aria-selected={mode === k}
            onClick={() => set({ mode: k })}
            className={`min-h-11 rounded-full transition ${mode === k ? "bg-ink text-white shadow" : "text-muted hover:text-ink"}`}
          >
            {label}
          </button>
        ))}
      </div>

      {mode === "WEEKS" ? (
        <div className="space-y-4">
          <div className="flex items-center justify-between gap-3 rounded-2xl bg-paper p-2">
            <button
              type="button"
              onClick={() => set({ weeks: Math.min(12, weeks + 1) })}
              className="inline-flex min-h-12 items-center gap-1 rounded-xl bg-card px-3 font-medium ring-1 ring-line hover:ring-ink/40"
              aria-label="שבוע מוקדם יותר"
            >
              <Plus className="size-4" /> שבוע
            </button>
            <div className="text-center">
              <div className="tabular font-display text-3xl font-extrabold">{weeks}</div>
              <div className="text-xs text-muted">{weeks === 1 ? "שבוע לפני" : "שבועות לפני"}</div>
            </div>
            <button
              type="button"
              onClick={() => set({ weeks: Math.max(1, weeks - 1) })}
              className="inline-flex min-h-12 items-center gap-1 rounded-xl bg-card px-3 font-medium ring-1 ring-line hover:ring-ink/40 disabled:opacity-40"
              disabled={weeks <= 1}
              aria-label="שבוע מאוחר יותר"
            >
              <Minus className="size-4" /> שבוע
            </button>
          </div>
          <div className="flex flex-wrap gap-2">
            {[1, 2, 3, 4].map((n) => (
              <button
                key={n}
                type="button"
                onClick={() => set({ weeks: n })}
                className={`min-h-10 rounded-full px-3.5 text-sm ring-1 transition ${weeks === n ? "bg-plate font-semibold ring-plate-deep" : "bg-card ring-line hover:ring-ink/40"}`}
              >
                {weeksLabel(n)}
                {n === 2 && <span className="ms-1 text-xs text-muted">(ברירת מחדל)</span>}
              </button>
            ))}
          </div>
        </div>
      ) : (
        <label className="block">
          <span className="mb-1 flex items-center gap-1.5 text-sm text-muted">
            <CalendarDays className="size-4" /> באיזה יום לשלוח את ההתראה?
          </span>
          <input
            type="date"
            value={date}
            max={toInputDate(testExpiry)}
            onChange={(e) => set({ date: e.target.value })}
            className="min-h-12 w-full rounded-xl border border-line bg-paper px-3 text-lg"
          />
        </label>
      )}

      <p className="mt-4 flex items-center gap-2 rounded-2xl bg-ink px-4 py-3 text-white">
        <BellRing className="size-5 shrink-0 text-plate" aria-hidden />
        <span>
          ההתראה תישלח בתאריך <strong className="tabular font-display text-plate">{formatDate(when)}</strong>
          <span className="block text-xs text-white/70">
            {inDays < 0 ? "התאריך כבר עבר, ההתראה תישלח בבדיקה היומית הבאה" : inDays === 0 ? "היום" : `בעוד ${inDays} ימים`} · טסט בתוקף עד {formatDate(testExpiry)}
          </span>
        </span>
      </p>
    </section>
  );
}
