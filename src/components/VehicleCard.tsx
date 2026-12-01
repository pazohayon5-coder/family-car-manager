import { ChevronLeft, FileText, ShieldCheck } from "lucide-react";
import Link from "next/link";
import { formatDate, testState } from "@/lib/format";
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

const EDGE = { overdue: "bg-bad", soon: "bg-warn", upcoming: "bg-il", valid: "bg-ok" } as const;

export function VehicleCard({ v, index }: { v: CardVehicle; index: number }) {
  const state = testState(v.testExpiry);
  return (
    <article
      className="rise group relative flex flex-col overflow-hidden rounded-[var(--radius-card)] bg-card shadow-[var(--shadow-card)] ring-1 ring-line transition hover:shadow-[var(--shadow-lift)]"
      style={{ animationDelay: `${index * 50}ms` }}
    >
      {/* thin status strip on top: the colour says how urgent the test is */}
      <span className={`absolute inset-x-0 top-0 h-1 ${EDGE[state]}`} aria-hidden />
      <div className="relative flex-1 p-4 pt-5 [&>*:not(a)]:pointer-events-none">
        <Link href={`/vehicles/${v.id}`} className="absolute inset-0 z-0" aria-label={`${v.make} ${v.model}: פרטים ומסמכים`} />

        <div className="flex items-start justify-between gap-3">
          <div className="min-w-0">
            <h3 className="truncate font-display text-lg leading-tight font-bold">
              {v.make} {v.model}
            </h3>
            <p className="mt-1 flex items-center gap-1.5 text-sm text-muted">
              <span className="size-2 shrink-0 rounded-full" style={{ background: v.householdColor }} aria-hidden />
              <span className="truncate font-medium text-ink-soft">{v.drivers}</span>
              {v.year && <span className="tabular">· {v.year}</span>}
            </p>
          </div>
          <ChevronLeft className="mt-0.5 size-5 shrink-0 text-muted transition group-hover:-translate-x-0.5" aria-hidden />
        </div>

        <div className="mt-3 flex flex-wrap items-center justify-between gap-2">
          <span className="pointer-events-auto relative z-10">
            <Plate plate={v.plate} size="sm" />
          </span>
          <TestPill expiry={v.testExpiry} />
        </div>
      </div>

      <div className="flex items-center justify-between gap-2 border-t border-line bg-paper/60 px-3 py-2">
        <span className="tabular ps-1 text-xs text-muted">טסט עד {formatDate(v.testExpiry)}</span>
        <div className="flex gap-1.5">
          <DocLink href={`/vehicles/${v.id}?doc=TEST`} enabled={v.hasTest} Icon={FileText} label="טסט" />
          <DocLink href={`/vehicles/${v.id}?doc=INSURANCE`} enabled={v.hasInsurance} Icon={ShieldCheck} label="ביטוח" />
        </div>
      </div>
    </article>
  );
}

function DocLink({ href, enabled, Icon, label }: { href: string; enabled: boolean; Icon: typeof FileText; label: string }) {
  return (
    <Link
      href={href}
      className={`inline-flex min-h-10 items-center gap-1.5 rounded-full bg-card px-3 text-sm font-medium ring-1 ring-line transition hover:ring-ink/40 ${
        enabled ? "" : "pointer-events-none opacity-40"
      }`}
    >
      <Icon className="size-4" aria-hidden /> {label}
    </Link>
  );
}
