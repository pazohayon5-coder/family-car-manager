import { ArrowRight, CalendarCheck2, Lock, Users } from "lucide-react";
import Link from "next/link";
import { notFound } from "next/navigation";
import { AppHeader } from "@/components/AppHeader";
import { ContactCard } from "@/components/ContactCard";
import { DeleteVehicle } from "@/components/DeleteVehicle";
import { DocumentVault, type VaultDoc } from "@/components/DocumentVault";
import type { FieldValues } from "@/components/FieldsForm";
import { NotifyPanel } from "@/components/NotifyPanel";
import { Plate } from "@/components/Plate";
import { PushToggle } from "@/components/PushToggle";
import { ReminderScheduler } from "@/components/ReminderScheduler";
import { TestPill } from "@/components/TestPill";
import { VehicleEditor } from "@/components/VehicleEditor";
import { prisma } from "@/lib/db";
import { driversLabel, householdColor } from "@/lib/drivers";
import { formatDate, toInputDate } from "@/lib/format";
import { recipientsFor } from "@/lib/notify";
import { canSeeVehicle, getActiveUser } from "@/lib/session";

export const dynamic = "force-dynamic";

export default async function VehiclePage({
  params,
  searchParams,
}: {
  params: Promise<{ id: string }>;
  searchParams: Promise<{ doc?: string }>;
}) {
  const { id } = await params;
  const { doc } = await searchParams;
  const [v, user, households] = await Promise.all([
    prisma.vehicle.findUnique({
      where: { id },
      include: {
        household: { include: { users: true } },
        documents: true,
        reminder: true,
        notifications: { include: { user: true }, orderBy: { createdAt: "desc" }, take: 30 },
      },
    }),
    getActiveUser(),
    prisma.household.findMany({ orderBy: { createdAt: "asc" } }),
  ]);
  if (!v) notFound();

  if (!canSeeVehicle(user, v)) {
    return (
      <>
        <AppHeader />
        <main className="mx-auto max-w-md px-4 py-16 text-center">
          <Lock className="mx-auto size-10 text-muted" />
          <p className="mt-3 font-display text-lg font-bold">הרכב הזה לא משויך אליך</p>
          <Link href="/" className="mt-4 inline-block text-il underline">חזרה לרשימה</Link>
        </main>
      </>
    );
  }

  const recipients = await recipientsFor(v.id);
  const auto: string[] = JSON.parse(v.autoFields);
  const values: FieldValues = {
    plate: v.plate,
    make: v.make,
    model: v.model,
    year: v.year ? String(v.year) : "",
    testExpiry: toInputDate(v.testExpiry),
    insuranceCompany: v.insuranceCompany ?? "",
    insurancePolicyNo: v.insurancePolicyNo ?? "",
    insuranceType: v.insuranceType ?? "",
    driverMinAge: v.driverMinAge ?? "",
    allowedDrivers: v.allowedDrivers ?? "",
    insuranceStart: toInputDate(v.insuranceStart),
    insuranceEnd: toInputDate(v.insuranceEnd),
    insurancePhone: v.insurancePhone ?? "",
    roadsidePhone: v.roadsidePhone ?? "",
    claimsPhone: v.claimsPhone ?? "",
  };
  const docs: VaultDoc[] = v.documents.map((d) => ({
    id: d.id,
    type: d.type as VaultDoc["type"],
    fileName: d.fileName,
    mimeType: d.mimeType,
    uploadedAt: d.uploadedAt.toISOString(),
  }));

  return (
    <>
      <AppHeader>
        <div className="mx-auto max-w-6xl px-4 pb-6 sm:px-6">
          <Link href="/" className="mb-3 inline-flex min-h-10 items-center gap-1 text-sm text-white/75 hover:text-white">
            <ArrowRight className="size-4" /> כל הרכבים
          </Link>
          <div className="flex flex-wrap items-end justify-between gap-4">
            <div>
              <h1 className="font-display text-3xl font-extrabold sm:text-4xl">
                {v.make} {v.model}
              </h1>
              <p className="mt-1 flex flex-wrap items-center gap-x-3 gap-y-1 text-white/75">
                <span className="inline-flex items-center gap-1.5">
                  <span className="size-2.5 rounded-full" style={{ background: householdColor(v) }} />
                  <Users className="size-4" /> {driversLabel(v)}
                </span>
                {v.year && <span>· {v.year}</span>}
                <span>· רשום על שם {v.registeredOwner}</span>
              </p>
            </div>
            <div className="flex flex-wrap items-center gap-3">
              <Plate plate={v.plate} size="lg" />
            </div>
          </div>
          <div className="mt-4 flex flex-wrap items-center gap-3">
            <span className="rounded-full bg-white px-1 py-1">
              <TestPill expiry={v.testExpiry} large />
            </span>
            <span className="inline-flex items-center gap-1.5 text-sm text-white/80">
              <CalendarCheck2 className="size-4" /> טסט בתוקף עד {formatDate(v.testExpiry)}
            </span>
          </div>
        </div>
      </AppHeader>

      <main className="mx-auto grid max-w-6xl gap-4 px-4 pt-5 pb-16 sm:px-6 lg:grid-cols-[1.25fr_1fr]">
        <div className="min-w-0 space-y-4">
          <DocumentVault vehicleId={v.id} plate={v.plate} docs={docs} openInitially={doc === "TEST" || doc === "INSURANCE" ? doc : undefined} />
          <ContactCard
            company={v.insuranceCompany}
            policyNo={v.insurancePolicyNo}
            insuranceType={v.insuranceType}
            driverMinAge={v.driverMinAge}
            allowedDrivers={v.allowedDrivers}
            insurancePhone={v.insurancePhone}
            roadsidePhone={v.roadsidePhone}
            claimsPhone={v.claimsPhone}
            auto={auto.some((k) => k.endsWith("Phone") || ["insuranceType", "driverMinAge", "allowedDrivers"].includes(k))}
          />
          <VehicleEditor
            vehicleId={v.id}
            initial={values}
            autoFields={auto}
            households={households.map((h) => ({ id: h.id, fullName: h.fullName }))}
            householdId={v.householdId}
            canEditDrivers={user?.role === "SUPER_ADMIN"}
          />
        </div>
        <div className="min-w-0 space-y-4">
          <ReminderScheduler
            vehicleId={v.id}
            testExpiry={v.testExpiry.toISOString()}
            initial={{
              mode: v.reminder?.mode ?? "WEEKS",
              weeksBefore: v.reminder?.weeksBefore ?? 2,
              specificDate: v.reminder?.specificDate?.toISOString() ?? null,
            }}
          />
          {user && <PushToggle userName={user.name} enabled={!!user.pushSubscription} />}
          <NotifyPanel
            vehicleId={v.id}
            recipients={recipients.map((r) => ({
              id: r.id,
              name: r.name,
              isAdmin: r.role === "SUPER_ADMIN",
              push: !!r.pushSubscription,
              phone: r.phone,
              email: r.email,
            }))}
            logs={v.notifications.map((n) => ({
              id: n.id,
              userName: n.user?.name ?? "—",
              channel: n.channel,
              status: n.status,
              trigger: n.trigger,
              createdAt: n.createdAt.toISOString(),
              detail: n.detail,
            }))}
          />
          <DeleteVehicle vehicleId={v.id} name={`${v.make} ${v.model}`} />
        </div>
      </main>
    </>
  );
}
