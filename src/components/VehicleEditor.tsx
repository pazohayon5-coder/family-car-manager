"use client";
import { useRouter } from "next/navigation";
import { useState, useTransition } from "react";
import { ChevronDown } from "lucide-react";
import { AutoBadge } from "./ContactCard";
import { FieldsForm, type FieldValues } from "./FieldsForm";

type HH = { id: string; fullName: string };

export function VehicleEditor({
  vehicleId,
  initial,
  autoFields,
  households,
  householdId,
  canEditDrivers,
}: {
  vehicleId: string;
  initial: FieldValues;
  autoFields: string[];
  households: HH[];
  householdId: string | null;
  canEditDrivers: boolean;
}) {
  const router = useRouter();
  const [editing, setEditing] = useState(false);
  const [open, setOpen] = useState(false);
  const [values, setValues] = useState(initial);
  const [hh, setHh] = useState(householdId ?? "");
  const [pending, start] = useTransition();
  const dirty = JSON.stringify(values) !== JSON.stringify(initial) || hh !== (householdId ?? "");

  function save() {
    const body: Record<string, string> = {};
    for (const k of Object.keys(values) as (keyof FieldValues)[]) if (values[k] !== initial[k]) body[k] = values[k];
    if (hh !== (householdId ?? "")) body.householdId = hh;
    start(async () => {
      await fetch(`/api/vehicles/${vehicleId}`, { method: "PATCH", body: JSON.stringify(body) });
      setEditing(false);
      router.refresh();
    });
  }

  return (
    <details
      open={open}
      onToggle={(e) => setOpen((e.target as HTMLDetailsElement).open)}
      className="group/d rounded-[var(--radius-card)] bg-card shadow-[var(--shadow-card)] ring-1 ring-line"
    >
      <summary className="flex min-h-14 cursor-pointer list-none items-center justify-between gap-2 px-4 py-3 sm:px-5 [&::-webkit-details-marker]:hidden">
        <span>
          <span className="block font-display text-lg font-bold">כל הפרטים</span>
          <span className="block text-xs text-muted">פרטי רכב, ביטוח ותאריכים</span>
        </span>
        <span className="flex items-center gap-2">
          {autoFields.length > 0 && <AutoBadge small />}
          <ChevronDown className="size-5 text-muted transition group-open/d:rotate-180" aria-hidden />
        </span>
      </summary>
      <div className="px-4 pb-4 sm:px-5 sm:pb-5">
      {editing && canEditDrivers && (
        <label className="mb-4 block">
          <span className="mb-1 block text-xs text-muted">מי נוהג בפועל</span>
          <select value={hh} onChange={(e) => setHh(e.target.value)} className="min-h-11 w-full rounded-xl border border-line bg-paper px-3">
            {households.map((h) => (
              <option key={h.id} value={h.id}>
                {h.fullName}
              </option>
            ))}
            <option value="">לא משויך</option>
          </select>
        </label>
      )}
      <FieldsForm
        values={values}
        auto={new Set(autoFields)}
        editing={editing}
        onToggleEdit={() => {
          if (editing) setValues(initial);
          setEditing(!editing);
        }}
        onChange={(k, v) => setValues((p) => ({ ...p, [k]: v }))}
      />
      {editing && (
        <div className="sticky bottom-3 mt-4 flex gap-2">
          <button onClick={save} disabled={!dirty || pending} className="min-h-12 flex-1 rounded-full bg-ink font-medium text-white disabled:opacity-50">
            {pending ? "שומר..." : "שמירת שינויים"}
          </button>
          <button
            onClick={() => {
              setValues(initial);
              setHh(householdId ?? "");
              setEditing(false);
            }}
            className="min-h-12 rounded-full bg-paper px-5 font-medium ring-1 ring-line"
          >
            ביטול
          </button>
        </div>
      )}
      </div>
    </details>
  );
}
