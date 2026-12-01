"use client";
import { Pencil, Sparkles } from "lucide-react";
import type { ExtractedFields } from "@/lib/extract-types";
import { FIELD_LABELS } from "@/lib/extract-types";
import { formatDate, formatPlate } from "@/lib/format";

export type FieldValues = Record<keyof ExtractedFields, string>;
type K = keyof ExtractedFields;

export const FIELD_GROUPS: { title: string; fields: K[] }[] = [
  { title: "פרטי הרכב", fields: ["plate", "make", "model", "year", "testExpiry"] },
  { title: "ביטוח", fields: ["insuranceCompany", "insuranceType", "insurancePolicyNo", "insuranceStart", "insuranceEnd"] },
  { title: "מי מותר לנהוג", fields: ["driverMinAge", "allowedDrivers"] },
  { title: "טלפונים של הביטוח", fields: ["claimsPhone", "roadsidePhone", "insurancePhone"] },
];

const DATE_FIELDS: K[] = ["testExpiry", "insuranceStart", "insuranceEnd"];
const LTR_FIELDS: K[] = ["plate", "year", "insurancePolicyNo", "insurancePhone", "roadsidePhone", "claimsPhone"];

export function display(k: K, v: string) {
  if (!v) return "—";
  if (DATE_FIELDS.includes(k)) return formatDate(v);
  if (k === "plate") return formatPlate(v);
  if (k === "driverMinAge") return `מגיל ${v}`;
  return v;
}

export function FieldsForm({
  values,
  auto,
  editing,
  onChange,
  onToggleEdit,
}: {
  values: FieldValues;
  auto: Set<string>;
  editing: boolean;
  onChange: (k: K, v: string) => void;
  onToggleEdit?: () => void;
}) {
  return (
    <div className="space-y-4">
      {onToggleEdit && (
        <label className="flex min-h-11 cursor-pointer items-center justify-between gap-3 rounded-2xl bg-paper px-4">
          <span className="flex items-center gap-2 font-medium">
            <Pencil className="size-4" /> עריכה ידנית
          </span>
          <span className="relative inline-flex">
            <input type="checkbox" className="peer sr-only" checked={editing} onChange={onToggleEdit} />
            <span className="h-7 w-12 rounded-full bg-line transition peer-checked:bg-ink" />
            <span className="absolute top-1 right-1 size-5 rounded-full bg-white shadow transition peer-checked:-translate-x-5" />
          </span>
        </label>
      )}
      {FIELD_GROUPS.map((g) => (
        <fieldset key={g.title}>
          <legend className="mb-1.5 font-display text-sm font-bold text-muted">{g.title}</legend>
          {editing ? (
            <div className="grid gap-2 sm:grid-cols-2">
              {g.fields.map((k) => (
                <label key={k} htmlFor={`f-${k}`} className="block rounded-xl bg-card px-3 py-2 ring-1 ring-line">
                  <span className="text-xs text-muted">{FIELD_LABELS[k]}</span>
                  <input
                    id={`f-${k}`}
                    dir={LTR_FIELDS.includes(k) ? "ltr" : undefined}
                    type={DATE_FIELDS.includes(k) ? "date" : k === "year" || k === "driverMinAge" ? "number" : k.endsWith("Phone") ? "tel" : "text"}
                    inputMode={k === "plate" ? "numeric" : undefined}
                    value={values[k] ?? ""}
                    onChange={(e) => onChange(k, e.target.value)}
                    className={`mt-0.5 min-h-10 w-full rounded-lg border border-line bg-paper px-2 text-base ${LTR_FIELDS.includes(k) ? "text-end" : ""}`}
                  />
                </label>
              ))}
            </div>
          ) : (
            <dl className="divide-y divide-line rounded-xl bg-paper/70 ring-1 ring-line">
              {g.fields.map((k) => (
                <div key={k} className="flex min-h-11 items-center justify-between gap-3 px-3 py-1.5">
                  <dt className="flex items-center gap-1 text-sm text-muted">
                    {FIELD_LABELS[k]}
                    {auto.has(k) && (
                      <Sparkles className="size-3.5 text-violet-500" aria-label="נוצר אוטומטית מהמסמכים" />
                    )}
                  </dt>
                  <dd dir={LTR_FIELDS.includes(k) ? "ltr" : undefined} className="tabular min-w-0 truncate text-end font-semibold">
                    {display(k, values[k])}
                  </dd>
                </div>
              ))}
            </dl>
          )}
        </fieldset>
      ))}
    </div>
  );
}
