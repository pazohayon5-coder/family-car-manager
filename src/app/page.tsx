import { CalendarClock, CarFront, CheckCircle2, Plus, XCircle } from "lucide-react";
import Link from "next/link";
import { AppHeader } from "@/components/AppHeader";
import { VehicleCard } from "@/components/VehicleCard";
import { prisma } from "@/lib/db";
import { driversLabel, householdColor } from "@/lib/drivers";
import { testState } from "@/lib/format";
import { getActiveUser } from "@/lib/session";

export const dynamic = "force-dynamic";

export default async function Dashboard({ searchParams }: { searchParams: Promise<{ h?: string }> }) {
  const { h } = await searchParams;
  const user = await getActiveUser();
  const isAdmin = user?.role === "SUPER_ADMIN";
  const households = await prisma.household.findMany({ orderBy: { createdAt: "asc" } });

  const scope = isAdmin ? {} : { householdId: user?.householdId ?? "__none__" };
  const all = await prisma.vehicle.findMany({
    where: scope,
    include: { household: true, documents: { select: { type: true } } },
    orderBy: { testExpiry: "asc" },
  });
  const vehicles = h && isAdmin ? all.filter((v) => v.householdId === h) : all;

  const counts = { total: all.length, valid: 0, upcoming: 0, overdue: 0 };
  for (const v of all) {
    const s = testState(v.testExpiry);
    if (s === "overdue") counts.overdue++;
    else if (s === "valid") counts.valid++;
    else counts.upcoming++;
  }

  const stats = [
    { label: "רכבים", value: counts.total, Icon: CarFront, cls: "text-white" },
    { label: "טסט בתוקף", value: counts.valid, Icon: CheckCircle2, cls: "text-emerald-300" },
    { label: "טסט מתקרב", value: counts.upcoming, Icon: CalendarClock, cls: "text-plate" },
    { label: "טסט פג", value: counts.overdue, Icon: XCircle, cls: "text-red-300" },
  ];

  return (
    <>
      <AppHeader>
        <div className="mx-auto max-w-6xl px-4 pb-6 sm:px-6">
          <p className="mb-3 text-sm text-white/75">
            שלום {user?.name}, {isAdmin ? "הנה כל הצי המשפחתי" : `הנה הרכבים של ${user?.household?.name ?? "הבית שלך"}`}
          </p>
          <dl className="grid grid-cols-4 overflow-hidden rounded-2xl bg-white/[0.06] ring-1 ring-white/10">
            {stats.map((s, i) => (
              <div key={s.label} className={`flex flex-col items-center px-1 py-2.5 sm:flex-row sm:justify-center sm:gap-3 sm:py-3 ${i ? "border-s border-white/10" : ""}`}>
                <dd className={`tabular order-first font-display text-2xl leading-none font-extrabold sm:text-3xl ${s.cls}`}>{s.value}</dd>
                <dt className="mt-1 flex items-center gap-1 text-[0.7rem] whitespace-nowrap text-white/70 sm:mt-0 sm:text-sm">
                  <s.Icon className={`size-3 sm:size-4 ${s.cls}`} aria-hidden />
                  {s.label}
                </dt>
              </div>
            ))}
          </dl>
        </div>
      </AppHeader>

      <main className="mx-auto max-w-6xl px-4 pt-5 pb-28 sm:px-6">
        {isAdmin && (
          <nav aria-label="סינון לפי זוג" className="-mx-4 mb-5 flex gap-2 overflow-x-auto px-4 pb-1 sm:mx-0 sm:px-0">
            <FilterChip href="/" active={!h} label="הכל" count={all.length} />
            {households.map((hh) => (
              <FilterChip
                key={hh.id}
                href={`/?h=${hh.id}`}
                active={h === hh.id}
                label={hh.name}
                color={hh.color}
                count={all.filter((v) => v.householdId === hh.id).length}
              />
            ))}
          </nav>
        )}

        {vehicles.length === 0 ? (
          <div className="rounded-[var(--radius-card)] border-2 border-dashed border-line bg-card/60 px-6 py-14 text-center">
            <CarFront className="mx-auto size-10 text-muted" aria-hidden />
            <p className="mt-3 font-display text-lg font-bold">אין עדיין רכבים כאן</p>
            <p className="mt-1 text-muted">מוסיפים רכב בשתי תמונות: טסט וביטוח.</p>
            <Link href="/vehicles/new" className="mt-5 inline-flex min-h-12 items-center gap-2 rounded-full bg-ink px-5 font-medium text-white">
              <Plus className="size-5" /> רכב חדש
            </Link>
          </div>
        ) : (
          <section className="grid gap-3 sm:grid-cols-2 sm:gap-4 lg:grid-cols-3">
            {vehicles.map((v, i) => (
              <VehicleCard
                key={v.id}
                index={i}
                v={{
                  id: v.id,
                  plate: v.plate,
                  make: v.make,
                  model: v.model,
                  year: v.year,
                  testExpiry: v.testExpiry,
                  insuranceCompany: v.insuranceCompany,
                  drivers: driversLabel(v),
                  householdColor: householdColor(v),
                  hasTest: v.documents.some((d) => d.type === "TEST"),
                  hasInsurance: v.documents.some((d) => d.type === "INSURANCE"),
                }}
              />
            ))}
          </section>
        )}
      </main>

      <Link
        href="/vehicles/new"
        className="fixed bottom-5 left-5 z-20 inline-flex min-h-13 items-center gap-2 rounded-full bg-plate px-5 font-display text-base font-bold text-ink shadow-[0_10px_30px_-8px_rgb(19_32_58/0.55)] ring-2 ring-ink/80 transition hover:-translate-y-0.5 sm:bottom-8 sm:left-8"
      >
        <Plus className="size-6" aria-hidden /> רכב חדש
      </Link>
    </>
  );
}

function FilterChip({ href, active, label, count, color }: { href: string; active: boolean; label: string; count: number; color?: string }) {
  return (
    <Link
      href={href}
      aria-current={active ? "page" : undefined}
      className={`inline-flex min-h-11 shrink-0 items-center gap-2 rounded-full px-4 text-[0.95rem] font-medium ring-1 transition ${
        active ? "bg-ink text-white ring-ink" : "bg-card text-ink ring-line hover:ring-ink/40"
      }`}
    >
      {color && <span className="size-2.5 rounded-full" style={{ background: color }} aria-hidden />}
      {label}
      <span className={`tabular rounded-full px-1.5 text-xs ${active ? "bg-white/20" : "bg-paper text-muted"}`}>{count}</span>
    </Link>
  );
}
