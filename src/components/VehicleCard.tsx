import { ChevronLeft, FileText, ShieldCheck, Users } from "lucide-react";
import Link from "next/link";
import { formatDate } from "@/lib/format";
import { Plate } from "./Plate";
import { TestPill } from "./TestPill";

export type CardVehicle = {
  id: string;
  plate: string;
  make: string;
  model: string;
  year: number | null;
  testExpiry: Date;
  insuranceCompany: string | null;
  drivers: string;
  householdColor: string;
  hasTest: boolean;
  hasInsurance: boolean;
};

export function VehicleCard({ v, index }: { v: CardVehicle; index: number }) {
  return (
    <article
      className="rise group relative flex flex-col overflow-hidden rounded-[var(--radius-card)] bg-card shadow-[var(--shadow-card)] ring-1 ring-line"
      style={{ animationDelay: `${index * 50}ms` }}
    >
      <span className="absolute inset-y-0 start-0 w-1.5" style={{ background: v.householdColor }} aria-hidden />
      <div className="relative flex flex-1 flex-col gap-3 p-4 ps-5 [&>*:not(a)]:pointer-events-none">
        <Link href={`/vehicles/${v.id}`} className="absolute inset-0 z-0" aria-label={`${v.make} ${v.model} – פרטים ומסמכים`} />
        <div className="flex items-start justify-between gap-2">
          <div className="min-w-0">
            <h3 className="truncate font-display text-xl font-bold">
              {v.make} {v.model}
            </h3>
            <p className="text-sm text-muted">
              {v.year ? `${v.year} · ` : ""}
              {v.insuranceCompany ? `מבוטח ב${v.insuranceCompany}` : "ביטוח לא הוזן"}
            </p>
          </div>
          <ChevronLeft className="mt-1 size-5 shrink-0 text-muted transition group-hover:-translate-x-0.5" aria-hidden />
        </div>
        <div className="flex flex-wrap items-center justify-between gap-3">
          <span className="pointer-events-auto relative z-10"><Plate plate={v.plate} /></span>
          <TestPill expiry={v.testExpiry} />
        </div>
        <p className="flex items-center gap-2 text-[0.95rem]">
          <Users className="size-4 text-muted" aria-hidden />
          <span className="text-muted">נוסעים בפועל:</span>
          <span className="font-semibold">{v.drivers}</span>
        </p>
        <p className="text-xs text-muted">תוקף טסט: {formatDate(v.testExpiry)}</p>
      </div>
      <div className="grid grid-cols-2 border-t border-line text-sm font-medium">
        <Link
          href={`/vehicles/${v.id}?doc=TEST`}
          className={`flex min-h-12 items-center justify-center gap-2 transition hover:bg-paper ${v.hasTest ? "" : "pointer-events-none opacity-40"}`}
        >
          <FileText className="size-4" aria-hidden /> טסט
        </Link>
        <Link
          href={`/vehicles/${v.id}?doc=INSURANCE`}
          className={`flex min-h-12 items-center justify-center gap-2 border-s border-line transition hover:bg-paper ${v.hasInsurance ? "" : "pointer-events-none opacity-40"}`}
        >
          <ShieldCheck className="size-4" aria-hidden /> ביטוח
        </Link>
      </div>
    </article>
  );
}
